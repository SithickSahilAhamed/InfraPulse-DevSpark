# InfraPulse with demo accounts | Team DevSpark

Forward Deployment Engineering · Vendor handover, evidence review and settlement rehearsal

## Launch

Open the [hosted demo](https://infrapulse-devspark-a1-85d498.mastermind-i-6484.chatgpt.site/) and choose **Project Manager → Sign in**. Use fictional data. The practice example stays in this browser tab. A new project is stored on the demo server.

## Create a shared project

1. Choose **New project** and enter the project name, road, six-digit PIN and first work zone. Select a rehearsal or a field schedule.
2. Tap the map, enter coordinates or select **Use my location** and allow GPS. Check the pin and radius. The PIN is a project label and does not locate the site. **Use Mumbai sample** selects a rehearsal location. If street data is unavailable, the grid and coordinate inputs still work.
3. Select **Next · Add vendors**. Enter each company, its work, the start date and duration. Choose **New vendor account** and set a unique username and temporary password of at least 12 characters. For a returning vendor, choose **Existing vendor account** and confirm their exact username before granting access. Add dependencies or keep the default sequence. Uncheck **Assign work now** for an unassigned contractor.
4. Select **Create project**. Save your private Project Manager link from **Invite team**. Keep one link for each project. Opening a role link grants that role to its holder. Share each non-vendor role link privately. Send a new vendor their temporary credentials separately. Account-based vendors sign in on the home page, replace the temporary password, then choose **My projects**. They can switch between assigned projects without switching roles.
5. Add zones or edit draft locations before selecting **Schedule work**. Check the **Decision timeline** for the current stages across that project's zones. **Stage history** records workflow changes. The project selector lists shared projects opened as manager in this tab and clears at sign-out.

## Practice project

The following instructions cover the local sample. Signing out keeps practice data in this tab. Large photos can exceed tab storage. Export the stage history before resetting the sample.

## Sign in and switch roles

Choose a tile to fill the username and demo password, then select **Sign in**. Start with Planner. All seven demo accounts share the password **demo123**. Use this fictional password only in the rehearsal.

| Account | Username | Access |
| --- | --- | --- |
| Planner / administrator | admin | Project setup, allocation, work plans and reset |
| Vendor A | vendora | Utility trenching |
| Vendor B | vendorb | Road resurfacing |
| Vendor C | vendorc | Road markings |
| Inspector | inspector | Evidence, checklists, investigations and sign-off |
| Citizen | citizen | Progress and discrepancies |
| Finance | finance | Settlement and reporting |

Sign out before selecting another practice role. Practice accounts are public examples. Shared projects require the project invitation or a vendor account. **Profile** and **Settings** are saved separately per role on this device. Registered vendor profiles follow the account. Six languages are available for navigation and common actions. Detailed instructions and server messages may remain in English.

## Camera evidence

**Take photo** opens an in-app camera for each stage. Grant camera and location access on an HTTPS device. New field projects require three camera receipts in order. The device time, GPS fix, accuracy, server time and SHA-256 fingerprint refer to the captured JPEG. The inspector can check the recorded coordinates. Offline capture times come from the device. File uploads in practice or rehearsal are labelled separately. A receipt cannot establish that a browser, GPS sensor or photographed scene is genuine.

## Five-minute demonstration

1. In Planner, schedule A1. Check that Vendor B must wait for the inspector’s sign-off. Show that Vendor A must be verified. Schedule A2 to show how a different zone with the same PIN can have the same hours. Return to A1.
2. Open Vendor A, request start, choose **Use illustrated evidence**, run YOLOv8 and submit all three stages.
3. As Inspector, confirm both checks. Enter 899 to demonstrate a refusal against the example 900 mm trench depth minimum. Return for rework with a reason. Have A submit corrected evidence and verify a new revision with a fictional reading of 920. In Planner, B should be ready while C remains blocked.
4. Repeat B and C individually. Use sample records of 96% and 105 mm respectively. Check the printable certificate after each approval. Open the project report to see the status of both zones.
5. In Citizen, report a loose cover against A. Try finance settlement to see the hold. As Inspector, record a finding. Confirming a defect reopens work and requires new evidence and reinspection. Resolving without rework documents why no correction was required. After clearance, Finance can record simulated settlement once. Export the audit.

## Edit the practice plan

- Use **Edit location** to set the centre and radius of a practice zone before scheduling. Use **Edit plan** to change the sample's three activities and prerequisites.
- Exclusive windows are compared within one project and zone. A scheduled window is a simulated planning interval. The laptop clock does not advance the sequence. Start requests check prerequisite approvals and occupancy. Awaiting review and correction reserve the zone. A defect cannot reassign a zone to another crew while occupied. Its settlement hold remains open.
- The optional Location check uses a planner-selected centre and radius. The contractor explicitly requests a browser reading. The centre distance plus reported accuracy must fit within the radius and the check must be less than five minutes old. A failed check blocks submission when enabled. This tests current device proximity only. It cannot establish image origin or prevent spoofing. Inputs use device time without attestation.
- **Site QR** creates a dated public snapshot. Anyone with the code can view its project name, road, PIN, zone, milestone statuses and up to twelve recent report statuses. Photos, contractor names, findings and finance details are excluded. A scanning device needs internet access. The visitor can copy a report code to the presenter. In the original project's Citizen tab, expand **Import a report from a QR visitor** and paste it. This manual handoff is required across devices. Regenerate the QR after changes. Codes are unsigned demo data.
- These are selectable roles on one device. The practice sample uses simulated accounts and payments. Printable documents and sample minima are fictional. They do not establish real construction compliance.

## AI interpretation

The model runs on each stage independently. A basic pixel contrast check flags nearly uniform images. Exact duplicate inputs in a set are rejected. These heuristics do not detect every alteration. A missing detection is inconclusive. The generic detector can mistake objects in the schematic for people. A trained inspector must check physical measurements, hidden work, material grades and test records independently. YOLO confidence never authorizes a milestone or payment.

The local QR encoder is [qrcode-generator 1.4.4](https://www.npmjs.com/package/qrcode-generator/v/1.4.4), copyright Kazuhiko Arase, MIT license in assets/QR-LICENSE.txt. The app uses no external QR service.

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
