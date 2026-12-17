# InfraPulse | Team DevSpark

**Forward Deployment Engineering** · A 3–5 minute browser rehearsal for the DevSpark Road Restoration Demo.

## Start on Windows

Download **InfraPulse-Offline.html** and open it directly in a current desktop Chrome or Edge browser. If Windows opens a text editor, right-click the file, choose **Open with**, and select the browser. Wait for the Planner dashboard. No installation, server, account, API key or Internet connection is needed. Keep WebAssembly and JavaScript enabled.

For the editable version, choose **Extract All** on the source ZIP, open the **InfraPulse** folder and double-click **index.html**. Keep the files and assets folder together. Changes to those sources affect index.html when reloaded. The separately supplied single-file copy is a snapshot.

Use one tab for the entire rehearsal. Every role sees the same in-memory scenario. Refreshing, closing the tab or confirming reset clears it. **Export CSV** first from a staff view. The export contains the decision log and any text entered, without the photos. Use synthetic data only.

## Five stops for the presenter

1. **Planner** — Select **Schedule all three vendors**, then **Try conflicting allocation**. Vendor B's 09:00–10:00 attempt overlaps A's exclusive A1 window. Open Vendor B and select **Request start**. Read the inspector prerequisite aloud. B is still blocked.
2. **Vendor A** — Select **Request start**. For an optional detector demonstration, choose **Model test only** and **Run YOLOv8**. Examine both images and the counts. Then choose **Use illustrated site pair**, **Run YOLOv8**, and **Submit evidence**. The rehearsal diagram represents the exposed trench and the installed utility. A review is now pending.
3. **Inspector** — Try **Verify milestone** with an incomplete checklist. Enter “Recheck trench dimensions and restore cones” and choose **Return for rework**. Show B is still blocked. Return to A, select **Use corrected site pair**, rerun the model and submit revision 2. As Inspector, confirm both demo checks and verify. In Planner, show A verified, B ready, and C blocked. No second crew has started yet.
4. **Vendors B and C** — Request B's start, use its illustrated resurfacing pair, run YOLOv8 and submit. Switch to Inspector, confirm both checks and verify. Repeat with C for markings. Point to **3 of 3 milestones verified**. No settlement has been recorded.
5. **Citizen and Finance** — In Citizen, select trenching and file “Loose utility cover near the east kerb.” Note the open ID. In Finance, attempt A's simulated settlement and show the refusal. In Inspector, enter a simulated finding such as “Cover secured and checked on site” and resolve the report. Return to Finance, record the simulated settlement, test duplicate prevention and export the timeline. Reset to rehearse again.

## What the demo controls

| A1 package | Planned window | Required predecessor |
| --- | --- | --- |
| Vendor A · Utility trenching | 08:00–11:00 | None |
| Vendor B · Road resurfacing | 11:00–14:00 | A verified on A1 |
| Vendor C · Road markings | 14:00–17:00 | B verified on A1 |

These are illustrative windows on a single simulated workday. The rehearsal advances through crew requests and inspector decisions, independent of the laptop clock. The planner checks exclusive reservations using segment and overlapping half-open intervals. Adjacent shifts can share an endpoint. PIN 400001 is descriptive. Only A1, Main Road, East Lane is shown. Times in the timeline use the device locale time zone and CSV timestamps use UTC.

The **Citizen** tab contains a local #citizen link simulating a site QR destination. Keep the same tab to retain progress. A new tab starts its own scenario. Reports attach to a specific verified, unsettled milestone. Every open report on that milestone must be resolved to lift its hold. A finding never initiates settlement.

Roles are selectable teaching roles with no account authentication. There is no site or GPS validation, persistent database, tamper protection, payment integration or external photo transfer. Local inspection decisions remain human actions. This is an independent teaching application.

## Evidence and model

- Select a readable JPEG, PNG or WebP on each side. Replacing either clears the previous analysis. Both calls must finish successfully before submission. If an error occurs, retry and check that the complete assets are present. An empty result is a successful inference with no supported detections above the threshold.
- The original schematic is drawn by scene.js. The illustrated stages show an open trench, installed utility, new surface and road markings. The correction adds cones. Illustrations can cause false positives, including person labels on a scene without people. Use the model test pair for recognizable objects. Its before and after photos are unrelated test scenes. Submission is disabled and byte-identical calibration files are rejected on import.
- The detector uses 80 COCO categories. It letterboxes each image onto a 640 × 640 RGB canvas with padding 114, divides channels by 255 and creates a float32 [1,3,640,640] tensor. It filters raw [1,84,8400] predictions at class confidence 0.25 and uses class-aware non-maximum suppression at IoU 0.45. Boxes are mapped through the actual resized width, height and padding. The count comparison does not track objects between images.
- Confidence applies to individual detections. No confidence threshold approves work. A zero count means “not detected.” Neither objects nor differences establish trench depth, hidden work, compaction, grade, marking compliance, location, capture time or completion.

## Files and bundled dependencies

- **index.html** provides the shell. **styles.css** handles responsive layout. **app.js** holds the rules, state, role views and export. **scene.js** draws the original SVG schematic and practice pairs. **vision.js** loads the model, runs both images and draws boxes. There is no build step.
- **assets/local.js** holds Base64 strings for the unmodified ONNX model (model), SIMD binary (wasm) and two example JPEGs (bus and sport). The runtime receives model bytes in memory and a local Blob URL for WASM, using a single CPU thread. **assets/ort.wasm.min.js** is the matching runtime. The standalone HTML inlines the same scripts, font, styles and notices.
- To inspect a dependency in the browser console, use `atob(localAssets.model).length` for the ONNX byte count. To refresh the bundle, encode the four original files as Base64 with no data URL prefix and preserve the window.localAssets keys. Keep the runtime JS and WASM from the same pinned package. Rerun the checks in TESTING.md if any dependency changes.

### Provenance and notices

| Component | Source and version | License / notice |
| --- | --- | --- |
| Ultralytics YOLOv8n detection | [Pinned ONNX export](https://huggingface.co/salim4n/yolov8n-detect-onnx/blob/98100409491fa67f62a2e780a4efe485b86dfd0b/yolov8n-onnx-web/yolov8n.onnx) · metadata identifies [Ultralytics 8.2.67](https://github.com/ultralytics/ultralytics/tree/v8.2.67), COCO, PyTorch 2.3.1 | AGPL-3.0 · LICENSE.txt |
| ONNX Runtime Web | [Microsoft 1.17.3](https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-1.17.3.tgz) · dist/ort.wasm.min.js and dist/ort-wasm-simd.wasm | MIT · assets/ORT-LICENSE.txt and assets/ThirdPartyNotices.txt |
| Model test photos | Ultralytics v8.3.0 examples [bus.jpg](https://github.com/ultralytics/ultralytics/blob/v8.3.0/ultralytics/assets/bus.jpg) and [zidane.jpg](https://github.com/ultralytics/ultralytics/blob/v8.3.0/ultralytics/assets/zidane.jpg) | [Repository license](https://github.com/ultralytics/ultralytics/blob/v8.3.0/LICENSE) · example use only, no separate photo rights asserted |
| Inter variable Latin | [Fontsource Inter 5.2.5](https://www.npmjs.com/package/@fontsource-variable/inter/v/5.2.5) | SIL Open Font License 1.1 · assets/OFL.txt |

This project's source is supplied under AGPL-3.0. Keep the source and license notices with redistributed copies. The included third-party notices apply to their respective components.

**SHA-256 for the decoded files**

```text
162ec5e9d2886fc411e4b81811c731e81a72c8f85571de1e0ab040833d92d4f2  yolov8n.onnx
6783fcd6647ce1b426a527c31412a9c40894552faa609e9c931b3239a3438071  ort-wasm-simd.wasm
654435ead2d823e56d5893ec53be49f6ddb7e827096561aae63501071470cf23  ort.wasm.min.js
c02019c4979c191eb739ddd944445ef408dad5679acab6fd520ef9d434bfbc63  bus.jpg
16d73869e3267a7d4ed00de8e860833bd1657c1b252e94c0c348277adc7b6edb  zidane.jpg
```
