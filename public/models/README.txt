Put the model files in this folder (public/models/) and commit them to GitHub.
Vercel will serve them as static files and the dashboard loads them automatically.

Required:
  binary_model.json        - exported from binary_LightGBM_random.joblib
  multiclass_model.json    - exported from multi_LightGBM_top20.joblib
  features.json            - from sentinel_outputs (77 features, in order)
  top20_features.json      - from sentinel_outputs (top 20 features, in order)

Optional:
  classes.json             - class names in label-encoder order
                             (default: BENIGN, Bot, DDoS, DoS Hulk, Patator, PortScan)
  benign_reference.json    - benign feature quantiles for plain-language explanations

See the Colab export snippet in the project README (nothing to install).
Alternatively, upload the same files inside the dashboard (Models & Settings page);
uploads are stored in that browser only.
