# Sentinel - Explainable IDS Dashboard

Mini-SIEM dashboard for the Sentinel project (Group D, ITU): an explainable
network intrusion detection system trained on CIC-IDS2017.

**Stack:** Vite + React + Tailwind CSS + Recharts. Models run **inside the
browser** (JSON-exported LightGBM trees traversed in JavaScript; ONNX files
are also accepted), so the site deploys on Vercel as a pure
static site - no backend, no server costs, and uploaded flow files never
leave the visitor's device.

## Features

- **Dashboard** - stat cards, attacks-over-time chart, attack family donut,
  top attacking source IPs, live alert stream, and a live global threat feed
  (SANS Internet Storm Center / DShield free API, no key needed).
- **Analyse Traffic** - upload a CICFlowMeter CSV, both LightGBM models score
  every flow in the browser, results stream in with playback speed control.
  Click any alert for plain-language reasons and a suggested action;
  confirm / dismiss alerts to measure the false-alarm rate.
- **AI Analyst** - chat assistant over **aggregated statistics only** (counts,
  families, top IPs - never raw flows). Uses Cohere `command-a-03-2025` when
  an API key is provided, otherwise local template answers.
- **Models & Settings** - upload model files, see load status, save the
  Cohere key.
- **Demo mode** - synthetic traffic (clearly labelled) to explore the UI
  before the real model files are added.
- **Live Capture** - connect to the Sentinel Live Agent running on your own
  PC (`sentinel_agent.py`, Scapy + Npcap) and watch your real network flows
  being scored in real time. The agent serves completed flows on
  `http://127.0.0.1:8765`; the dashboard polls it every 2 seconds. The
  dashboard must be open in a browser on the same PC. A flow appears a few
  seconds after it ends (idle timeout).

## Run locally

```bash
npm install
npm run dev
```

## Deploy on Vercel (via GitHub)

1. Push this folder to a GitHub repository (do **not** commit `node_modules`).
2. On vercel.com: **Add New Project -> Import** the repository.
3. Vercel auto-detects Vite (build command `npm run build`, output `dist`).
   No environment variables are needed. Click **Deploy**.

## Model files - where they go

Browsers cannot run `.joblib` files, so the two trained models are exported
to **JSON** once (snippet below, nothing to install) and placed in
**`public/models/`**:

| File | Source | Required |
|---|---|---|
| `public/models/binary_model.json` | exported from `binary_LightGBM_random.joblib` | yes |
| `public/models/multiclass_model.json` | exported from `multi_LightGBM_top20.joblib` | yes |
| `public/models/features.json` | `sentinel_outputs/features.json` | yes |
| `public/models/top20_features.json` | `sentinel_outputs/top20_features.json` | yes |
| `public/models/classes.json` | label-encoder class names | optional |
| `public/models/benign_reference.json` | benign quantiles (snippet below) | optional |

Commit those files and every visitor gets real predictions. Alternatively,
open the deployed site -> **Models & Settings** -> upload the same files;
uploads are stored in that browser (IndexedDB) and override the repo copies.

### Colab export snippet (nothing to install)

Run this in the same Colab notebook after training. It only uses `joblib`
and `json`, which are already there - no Hummingbird/ONNX conversion, no
version conflicts. The dashboard traverses these trees in JavaScript;
probabilities were verified to match LightGBM `predict_proba` exactly.

```python
import joblib, json

def export_model(model, path):
    dump = model.booster_.dump_model()
    trees = []
    for t in dump["tree_info"]:
        nodes = []
        def walk(node):
            idx = len(nodes); nodes.append(None)
            if "leaf_value" in node:
                nodes[idx] = [-1, 0, -1, -1, node["leaf_value"], 1]
            else:
                left = walk(node["left_child"]); right = walk(node["right_child"])
                nodes[idx] = [node["split_feature"], node["threshold"], left, right, 0,
                              1 if node.get("default_left", True) else 0]
            return idx
        walk(t["tree_structure"]); trees.append(nodes)
    json.dump({"format": "sentinel-lgbm-json-v1", "objective": dump.get("objective", ""),
               "num_class": int(dump.get("num_class", 1)), "trees": trees},
              open(path, "w"), separators=(",", ":"))

binary = joblib.load("sentinel_outputs/binary_LightGBM_random.joblib")
multi = joblib.load("sentinel_outputs/multi_LightGBM_top20.joblib")
export_model(binary, "binary_model.json")
export_model(multi, "multiclass_model.json")

# class names (optional - the dashboard defaults to the same order)
enc = joblib.load("sentinel_outputs/multi_label_encoder.joblib")
json.dump(list(enc.classes_), open("classes.json", "w"), indent=2)

# benign reference quantiles for plain-language explanations (optional)
top20 = json.load(open("sentinel_outputs/top20_features.json"))
ref = sample.loc[sample["Label"] == "BENIGN", top20].quantile([0.01, 0.1, 0.5, 0.9, 0.99])
reference = {f: {str(q): float(ref.loc[q, f]) for q in ref.index} for f in top20}
json.dump(reference, open("benign_reference.json", "w"), indent=2)

print("Done - download binary_model.json, multiclass_model.json, classes.json, benign_reference.json")
```

Then download those four files from Colab and put them in `public/models/`
(along with `features.json` and `top20_features.json` from `sentinel_outputs`).
Expected size: roughly 0.3 MB (binary) + 1.6 MB (multiclass) for 300-tree
models - small enough to commit to GitHub.

> Tip: run the notebook once with `QUICK = False` so the deployed models are
> trained on the full sample, then export and commit those.

## Cohere API key (AI Analyst)

1. Get a free trial key from <https://dashboard.cohere.com>.
2. Open the deployed dashboard -> **Models & Settings** -> paste the key -> **Save key**.

The key is stored only in that browser's local storage and is sent only to
Cohere's API. **Never commit the key to GitHub** - anything in frontend code
or a `VITE_` environment variable is public in the built site. Without a key,
the AI Analyst answers from local templates using the same aggregates.

## Live threat feed

The Dashboard shows the top attacking IPs from the SANS Internet Storm Center
(DShield) public API (`https://isc.sans.edu/api/sources/attacks/10?json`) -
free, no key, CORS-enabled, refreshed every 5 minutes. It is external context
only and is never mixed into model predictions.

## Privacy

- Uploaded CSVs are parsed and scored locally; nothing is uploaded anywhere.
- The AI Analyst receives aggregated statistics only, per the project proposal.
- Sentinel suggests actions (block / rate-limit / watch); it never blocks
  automatically - the analyst decides.
