#!/usr/bin/env python3
"""
Sentinel Live Agent - captures this PC's network traffic LIVE, builds
CIC-IDS2017 style flow features and streams them to the dashboard.

Run (Windows, admin PowerShell):
    pip install scapy
    python sentinel_agent.py
Then open the dashboard, go to Analyse Traffic and press
"Live Capture - Connect live" - alerts stream in, no CSV upload needed.
The agent listens on http://127.0.0.1:8765 (this PC only).

Note: Npcap (https://npcap.com) must be installed on Windows, otherwise
Scapy cannot capture packets. Only run this on your own PC / network.
"""
import argparse, csv, io, json, statistics, threading, time
from collections import defaultdict
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

COLUMNS = ["Flow ID","Source IP","Source Port","Destination IP","Destination Port",
"Protocol","Timestamp","Flow Duration","Total Fwd Packets","Total Backward Packets",
"Total Length of Fwd Packets","Total Length of Bwd Packets","Fwd Packet Length Max",
"Fwd Packet Length Min","Fwd Packet Length Mean","Fwd Packet Length Std",
"Bwd Packet Length Max","Bwd Packet Length Min","Bwd Packet Length Mean",
"Bwd Packet Length Std","Flow Bytes/s","Flow Packets/s","Flow IAT Mean","Flow IAT Std",
"Flow IAT Max","Flow IAT Min","Fwd IAT Total","Fwd IAT Mean","Fwd IAT Std","Fwd IAT Max",
"Fwd IAT Min","Bwd IAT Total","Bwd IAT Mean","Bwd IAT Std","Bwd IAT Max","Bwd IAT Min",
"Fwd PSH Flags","Bwd PSH Flags","Fwd URG Flags","Bwd URG Flags","Fwd Header Length",
"Bwd Header Length","Fwd Packets/s","Bwd Packets/s","Min Packet Length","Max Packet Length",
"Packet Length Mean","Packet Length Std","Packet Length Variance","FIN Flag Count",
"SYN Flag Count","RST Flag Count","PSH Flag Count","ACK Flag Count","URG Flag Count",
"CWE Flag Count","ECE Flag Count","Down/Up Ratio","Average Packet Size",
"Avg Fwd Segment Size","Avg Bwd Segment Size","Fwd Avg Bytes/Bulk","Fwd Avg Packets/Bulk",
"Fwd Avg Bulk Rate","Bwd Avg Bytes/Bulk","Bwd Avg Packets/Bulk","Bwd Avg Bulk Rate",
"Subflow Fwd Packets","Subflow Fwd Bytes","Subflow Bwd Packets","Subflow Bwd Bytes",
"Init_Win_bytes_forward","Init_Win_bytes_backward","act_data_pkt_fwd",
"min_seg_size_forward","Active Mean","Active Std","Active Max","Active Min",
"Idle Mean","Idle Std","Idle Max","Idle Min","Label"]

def stats(xs):
    if not xs: return (0,0,0,0)
    return (max(xs), min(xs), statistics.fmean(xs),
            statistics.pstdev(xs) if len(xs) > 1 else 0)

def iats(times):
    d = [(b-a)*1e6 for a,b in zip(times, times[1:])]  # microseconds, CIC style
    if not d: return (0,0,0,0,0)
    return (sum(d), statistics.fmean(d), statistics.pstdev(d) if len(d)>1 else 0, max(d), min(d))

class Flow:
    def __init__(self, src, sport, dst, dport, proto, t):
        self.src, self.sport, self.dst, self.dport, self.proto = src, sport, dst, dport, proto
        self.start = self.last = t
        self.fwd_len, self.bwd_len = [], []
        self.fwd_t, self.bwd_t, self.all_t = [], [], []
        self.fwd_hdr = self.bwd_hdr = 0
        self.flags = defaultdict(int)
        self.fwd_psh = self.bwd_psh = self.fwd_urg = self.bwd_urg = 0
        self.init_win_fwd = self.init_win_bwd = -1
        self.act_data_fwd = 0
        self.min_seg_fwd = 0
    def add(self, forward, t, length, hdr, flags, win, payload):
        self.last = t; self.all_t.append(t)
        if forward:
            self.fwd_len.append(length); self.fwd_t.append(t); self.fwd_hdr += hdr
            if self.init_win_fwd < 0: self.init_win_fwd = win
            if payload > 0: self.act_data_fwd += 1
            if hdr and (not self.min_seg_fwd or hdr < self.min_seg_fwd): self.min_seg_fwd = hdr
            if 'P' in flags: self.fwd_psh += 1
            if 'U' in flags: self.fwd_urg += 1
        else:
            self.bwd_len.append(length); self.bwd_t.append(t); self.bwd_hdr += hdr
            if self.init_win_bwd < 0: self.init_win_bwd = win
            if 'P' in flags: self.bwd_psh += 1
            if 'U' in flags: self.bwd_urg += 1
        for f, name in [('F','FIN'),('S','SYN'),('R','RST'),('P','PSH'),
                        ('A','ACK'),('U','URG'),('C','CWE'),('E','ECE')]:
            if f in flags: self.flags[name] += 1
    def row(self):
        dur_us = max((self.last - self.start) * 1e6, 1)
        dur_s = dur_us / 1e6
        fmax,fmin,fmean,fstd = stats(self.fwd_len)
        bmax,bmin,bmean,bstd = stats(self.bwd_len)
        all_len = self.fwd_len + self.bwd_len
        amax,amin,amean,astd = stats(all_len)
        _, iat_mean, iat_std, iat_max, iat_min = iats(self.all_t)
        f_tot,f_mean,f_std,f_max,f_min = iats(self.fwd_t)
        b_tot,b_mean,b_std,b_max,b_min = iats(self.bwd_t)
        nf, nb = len(self.fwd_len), len(self.bwd_len)
        lf, lb = sum(self.fwd_len), sum(self.bwd_len)
        return {
            "Flow ID": f"{self.src}-{self.dst}-{self.sport}-{self.dport}-{self.proto}",
            "Source IP": self.src, "Source Port": self.sport,
            "Destination IP": self.dst, "Destination Port": self.dport,
            "Protocol": self.proto,
            "Timestamp": datetime.fromtimestamp(self.start).strftime("%d/%m/%Y %H:%M:%S"),
            "Flow Duration": round(dur_us, 1),
            "Total Fwd Packets": nf, "Total Backward Packets": nb,
            "Total Length of Fwd Packets": lf, "Total Length of Bwd Packets": lb,
            "Fwd Packet Length Max": fmax, "Fwd Packet Length Min": fmin,
            "Fwd Packet Length Mean": round(fmean,2), "Fwd Packet Length Std": round(fstd,2),
            "Bwd Packet Length Max": bmax, "Bwd Packet Length Min": bmin,
            "Bwd Packet Length Mean": round(bmean,2), "Bwd Packet Length Std": round(bstd,2),
            "Flow Bytes/s": round((lf+lb)/dur_s,2), "Flow Packets/s": round((nf+nb)/dur_s,2),
            "Flow IAT Mean": round(iat_mean,2), "Flow IAT Std": round(iat_std,2),
            "Flow IAT Max": iat_max, "Flow IAT Min": iat_min,
            "Fwd IAT Total": f_tot, "Fwd IAT Mean": round(f_mean,2),
            "Fwd IAT Std": round(f_std,2), "Fwd IAT Max": f_max, "Fwd IAT Min": f_min,
            "Bwd IAT Total": b_tot, "Bwd IAT Mean": round(b_mean,2),
            "Bwd IAT Std": round(b_std,2), "Bwd IAT Max": b_max, "Bwd IAT Min": b_min,
            "Fwd PSH Flags": self.fwd_psh, "Bwd PSH Flags": self.bwd_psh,
            "Fwd URG Flags": self.fwd_urg, "Bwd URG Flags": self.bwd_urg,
            "Fwd Header Length": self.fwd_hdr, "Bwd Header Length": self.bwd_hdr,
            "Fwd Packets/s": round(nf/dur_s,2), "Bwd Packets/s": round(nb/dur_s,2),
            "Min Packet Length": amin, "Max Packet Length": amax,
            "Packet Length Mean": round(amean,2), "Packet Length Std": round(astd,2),
            "Packet Length Variance": round(astd**2,2),
            "FIN Flag Count": self.flags['FIN'], "SYN Flag Count": self.flags['SYN'],
            "RST Flag Count": self.flags['RST'], "PSH Flag Count": self.flags['PSH'],
            "ACK Flag Count": self.flags['ACK'], "URG Flag Count": self.flags['URG'],
            "CWE Flag Count": self.flags['CWE'], "ECE Flag Count": self.flags['ECE'],
            "Down/Up Ratio": round(nb/nf) if nf else 0,
            "Average Packet Size": round((lf+lb)/(nf+nb),2) if nf+nb else 0,
            "Avg Fwd Segment Size": round(fmean,2), "Avg Bwd Segment Size": round(bmean,2),
            "Fwd Avg Bytes/Bulk": 0, "Fwd Avg Packets/Bulk": 0, "Fwd Avg Bulk Rate": 0,
            "Bwd Avg Bytes/Bulk": 0, "Bwd Avg Packets/Bulk": 0, "Bwd Avg Bulk Rate": 0,
            "Subflow Fwd Packets": nf, "Subflow Fwd Bytes": lf,
            "Subflow Bwd Packets": nb, "Subflow Bwd Bytes": lb,
            "Init_Win_bytes_forward": self.init_win_fwd,
            "Init_Win_bytes_backward": self.init_win_bwd,
            "act_data_pkt_fwd": self.act_data_fwd,
            "min_seg_size_forward": self.min_seg_fwd,
            "Active Mean": 0, "Active Std": 0, "Active Max": 0, "Active Min": 0,
            "Idle Mean": 0, "Idle Std": 0, "Idle Max": 0, "Idle Min": 0,
            "Label": "BENIGN",  # live traffic has no ground-truth label; the dashboard model decides
        }

flows = {}
lock = threading.Lock()
packet_count = 0
completed = []          # completed flows waiting for the dashboard
seq_counter = 0         # sequence number of each completed flow
IDLE_TIMEOUT = 8        # seconds of silence after which a flow is complete
MAX_FLOW_AGE = 180      # seconds: flush even long-lived connections after this
started_at = time.time()

def expire_flows():
    """Background thread: move idle/finished flows to the completed list
    so the dashboard can pick them up live."""
    global seq_counter
    while True:
        time.sleep(1)
        now = time.time()
        with lock:
            done_keys = [k for k, f in flows.items()
                         if now - f.last > IDLE_TIMEOUT or now - f.start > MAX_FLOW_AGE]
            for k in done_keys:
                f = flows.pop(k)
                seq_counter += 1
                row = f.row()
                row["_seq"] = seq_counter
                row["_ts"] = f.start
                completed.append(row)
            del completed[:-5000]  # keep only the latest 5000

def handle_packet(pkt):
    global packet_count
    try:
        from scapy.all import IP, TCP, UDP
        if IP not in pkt: return
        ip = pkt[IP]
        if TCP in pkt:
            l4, proto = pkt[TCP], 6
            flags = str(l4.flags); win = l4.window
            hdr = len(l4); payload = len(bytes(l4.payload))
        elif UDP in pkt:
            l4, proto = pkt[UDP], 17
            flags, win, hdr, payload = "", -1, 8, len(bytes(l4.payload))
        else:
            return
        src, dst, sport, dport = ip.src, ip.dst, int(l4.sport), int(l4.dport)
        t = float(pkt.time)
        with lock:
            packet_count += 1
            key = (src, sport, dst, dport, proto)
            rkey = (dst, dport, src, sport, proto)
            if key in flows:
                flows[key].add(True, t, len(pkt), hdr, flags, win, payload)
            elif rkey in flows:
                flows[rkey].add(False, t, len(pkt), hdr, flags, win, payload)
            else:
                f = Flow(src, sport, dst, dport, proto, t)
                f.add(True, t, len(pkt), hdr, flags, win, payload)
                flows[key] = f
    except Exception:
        pass  # never let one malformed packet stop the agent

def rows():
    with lock:
        done = [{k: v for k, v in r.items() if not k.startswith("_")} for r in completed]
        return done + [f.row() for f in flows.values()]

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def cors(self):
        # Even when the dashboard is hosted on Vercel (https), the browser
        # needs permission to read from localhost - these headers grant it.
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Access-Control-Allow-Private-Network", "true")
    def do_OPTIONS(self):
        self.send_response(204); self.cors(); self.end_headers()
    def send_json(self, obj):
        body = json.dumps(obj).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.cors(); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/flows":
            since = int(parse_qs(parsed.query).get("since", ["0"])[0] or 0)
            with lock:
                new = [r for r in completed if r["_seq"] > since]
                last = seq_counter
            self.send_json({"flows": new, "lastSeq": last})
        elif parsed.path == "/api/status":
            with lock:
                active, done = len(flows), len(completed)
            self.send_json({"packets": packet_count, "activeFlows": active,
                            "completedFlows": done,
                            "uptimeSeconds": int(time.time() - started_at)})
        elif parsed.path.startswith("/flows.csv"):
            buf = io.StringIO(); w = csv.DictWriter(buf, fieldnames=COLUMNS)
            w.writeheader(); w.writerows(rows())
            body = buf.getvalue().encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/csv")
            self.send_header("Content-Disposition", "attachment; filename=sentinel_live_flows.csv")
            self.cors(); self.end_headers(); self.wfile.write(body)
        elif parsed.path.startswith("/status"):
            self.send_json({"packets": packet_count, "flows": len(rows())})
        else:
            body = (f"<h2>Sentinel Live Agent is running</h2>"
                    f"<p>Packets: {packet_count} | Completed flows: {len(completed)}</p>"
                    f"<p>Open the dashboard, go to Analyse Traffic and press "
                    f"<b>Live Capture - Connect live</b> - alerts will stream in.</p>"
                    f"<p>Or <a href='/flows.csv'>download flows.csv</a> and upload it to the dashboard.</p>").encode()
            self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8")
            self.cors(); self.end_headers(); self.wfile.write(body)

def main():
    global IDLE_TIMEOUT
    ap = argparse.ArgumentParser()
    ap.add_argument("--seconds", type=int, default=0, help="capture duration in seconds (0 = until Ctrl+C, live mode)")
    ap.add_argument("--iface", default=None, help="network interface name (default: Scapy chooses)")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--idle", type=int, default=8, help="seconds of silence after which a flow counts as complete")
    args = ap.parse_args()
    IDLE_TIMEOUT = args.idle
    try:
        from scapy.all import sniff
    except ImportError:
        print("Scapy not found. Run first:  pip install scapy")
        print("Windows also needs Npcap: https://npcap.com (tick WinPcap API-compatible mode during install)")
        return
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    threading.Thread(target=expire_flows, daemon=True).start()
    print(f"Agent running at http://127.0.0.1:{args.port}/")
    print("Now open the dashboard, go to Analyse Traffic and press 'Live Capture - Connect live'.")
    print("Alerts will stream in live. Press Ctrl+C to stop.")
    try:
        sniff(prn=handle_packet, store=False, iface=args.iface,
              timeout=args.seconds if args.seconds > 0 else None)
    except PermissionError:
        print("Permission denied - reopen PowerShell with 'Run as administrator' and try again.")
        return
    except KeyboardInterrupt:
        pass
    print(f"\nDone: {packet_count} packets, {len(rows())} flows.")
    print(f"Download the CSV from http://127.0.0.1:{args.port}/flows.csv before closing the agent.")
    try:
        input("Press Enter to close...")
    except EOFError:
        pass

if __name__ == "__main__":
    main()
