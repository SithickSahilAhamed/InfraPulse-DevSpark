# InfraPulse · Use case 2

## Three-minute rehearsal

Use the practice project in **one tab**. Switch roles by signing out. Keep the tab open and use fictional information. The practice illustrations and readings have no field validity.

1. **Project Manager** · Select PIN 400001, A1 East Lane. Schedule the work and try the conflicting allocation. Show the responsible vendor, reserved window and downstream dependency.
2. **Vendor A** · Start trenching, use the sample images, analyze all three stages and submit. Explain that field projects additionally enforce shift, location and capture rules.
3. **Inspector** · Compare the images. Expand AI scene review and select a stage. Try the road mask and relative depth. If the network is unavailable, skip the optional models. Verify the checklist and try 899 mm against the demo minimum of 900 mm. Show the refusal. Enter the simulated 900 mm reading and sign off. Show the next vendor's eligibility.
4. **Citizen and Finance** · Report a discrepancy against the verified activity before settlement. Show the investigation hold in Finance. Switch to Inspector, resolve the fictional report with a reason, then return to Finance to record simulated settlement. No money moves.

## Shared project extensions

- Link a second project you manage in Command centre. Filter by PIN. Overlapping circular zones and intersecting reservation windows show the vendor names and common interval in IST. Filters limit which projects are compared. The linked view provides planning advice. Field bookings in the same database also have a server-side lock, even for unlinked projects. Rehearsals stay isolated. No external PIN registry is connected.
- On a camera-capable HTTPS device, allow location and camera access. Optionally enable tilt before capturing. Pitch and roll come from recent device orientation events. A server receipt binds submitted metadata to the image. It cannot establish hardware identity or rule out spoofed sensors.
- In Finance, check the authorization after verification, invoice preparation and simulated funding. Eligibility is recalculated on reads. Open holds prevent clearance. An authorization reserves no funds. Final recording still requires Finance confirmation and server checks.

## What the tools measure

The score tests photo usability. The screen requires an average of at least 85/100 and at least 60 per stage. Image statistics and object detections are client supplied. A high score alone cannot certify construction or release payment.

[SegFormer](https://huggingface.co/Xenova/segformer-b0-finetuned-cityscapes-1024-1024) estimates scene classes. [Depth Anything V2 Small](https://huggingface.co/onnx-community/depth-anything-v2-small) estimates relative depth within one frame. Allow approximately 32 MB of additional downloads on first use of both. The optional analysis runs locally. Normal shared evidence submission still sends photos to the project server. Review upstream licenses before further distribution or commercial use.

For a photo with a visible ruler, enter its known length in millimetres and mark both ruler ends followed by both target ends. Keep ruler and target parallel and in the same plane. The estimate is sensitive to perspective. Confirm dimensions, compaction, materials and barriers through appropriate field instruments, records and inspection.

## Checks before presenting

Use Node 22.13+ and the setup in [HANDOVER.md](HANDOVER.md). Run these from the repository root.

```sh
node tests/team.mjs
node tests/hackathon.mjs
npm run build
```

Rehearse on the presentation network and device. Check camera permission, GPS accuracy, model downloads, the map layer and the complete role handoff. Use only demo data. Independent device concurrency, physical sensor integrity, production escrow and road-specification certification require separate validation.

## Additional field checks and optional integrations

### Barrier and specification review

The regular photo scan searches each stage for repeating red or orange and white stripe patterns across multiple rows. The optional SegFormer overlay shows fence pixels in pink. A fence covering at least 0.5% of the frame triggers a review prompt. Signs, vehicles and permanent fencing can give false positives. Poor lighting, partial views and unstriped barriers can give false negatives. Neither signal certifies worker protection.

Select an image in AI scene review and run Relative depth, then Measure with reference on that image. The ruler compares the scaled length against the job minimum for mm, cm or m. If the four selected points differ by more than 38 levels on the model's normalized 0–255 scale, the tool asks for a better view and withholds the comparison. These are prototype screening heuristics. Using the ruler alone gives a scale-only comparison. The inspector retains control of the recorded reading. Keep density tests and material certificates separate.

### Field allocation

The shared Worker checks reservations in the same SQL statement that updates the project. It compares circular boundaries across projects, including across PIN boundaries. For overlapping days and daily IST shifts, only one intersecting field reservation can succeed. Touching shifts can be scheduled separately. Starting work also checks for unfinished active, rework or in-review work at the same site even after its planned window. Resolve the earlier job with its manager and inspector before retrying. Existing conflicting records are not rewritten. The query scans stored projects, so benchmark it before scaling.

### Security-key confirmation

This option requires a managed enrollment process outside InfraPulse. Use a trusted registrar for the exact HTTPS hostname. Verify hardware attestation and vendor identity at enrollment. Export the credential ID and COSE public key as unpadded base64url. Never export a private key.

Set the Worker secret `IP_FIELD_KEYS` to a JSON string with the following structure. Replace all example identifiers with the internal project and vendor IDs. Do not use invitation URLs.

```json
{"PROJECT_ID":{"VENDOR_ID":{"origin":"https://your-host.example","id":"CREDENTIAL_ID","publicKey":"COSE_PUBLIC_KEY"}}}
```

Sign in again after provisioning. Confirm each of the three camera captures online using a browser with WebAuthn JSON support. The Worker verifies the enrolled key, user verification, origin, relying party and a short-lived challenge tied to the project, vendor, revision, stage, image and location receipt. Backup-eligible credentials are rejected. Unconfigured projects retain their existing capture rules. The signature attests confirmation of the submitted data. It cannot prove GPS sensor integrity, capture origin or the accuracy of a device clock.

### Stripe Connect sandbox

Use a funded Stripe test platform and a test connected account that can receive INR transfers. Set Worker secrets through the host's secret manager. Keep them out of the browser, Git and chat.

- `IP_STRIPE_TEST_KEY` accepts only an sk_test_ key.
- `IP_TEST_ACCOUNTS` maps internal IDs to test destinations, for example `{"PROJECT_ID":{"VENDOR_ID":"acct_EXAMPLE"}}`.

Reload Finance after configuring the secrets. Record the existing simulated settlement, then select **Send Stripe test transfer** and confirm. Only Finance can mirror an eligible receipt. The server chooses the net amount, currency and destination. It validates the test response and stores the transfer ID. If the network fails, check the provider dashboard and retry with the same receipt within 23 hours. Preserve the same platform and destination during retries. A per-invoice idempotency key protects retries. No bank payout or live escrow is enabled.

The automated suite uses software-generated WebAuthn assertions and mocked Stripe responses. Validate separately on the enrolled device and in the provider sandbox before demonstrating those integrations.

## Evidence and approval rehearsal

Use Photo verification → Before and after for a local comparison. New shared projects use the approval queue. Existing managers can opt in using Enable payment approvals. Unsettled draft bills will need review. Invite the Administrator separately. The local walkthrough stays isolated. After sign-off, use Approvals to exchange messages, confirm the work order and invoice, confirm deductions, recommend, authorize and reconcile. Finance uses Payments for deposits and holds. The preview creates an email draft only. The application cannot verify email delivery. Use the role dashboard for decisions. All ledger entries remain simulations.

Each browser runs OpenCV ORB alignment, YOLO object detection and experimental synthetic-image classification. Run node tests/team.mjs and node tests/hackathon.mjs from the project root. See public/assets/Evidence-NOTICES.txt for attribution. To rebuild origin.bin, download https://huggingface.co/bstm01/ai-vs-real-image-detector-yolo26/resolve/main/best%20(1).onnx as origin.onnx (SHA256 251b901089098e9cbc86209a48ec872e435b501ddedd90c1932578db39b1f6b6). With onnxruntime 1.22 and onnx 1.18 run

```python
from onnxruntime.quantization import quantize_dynamic, QuantType
quantize_dynamic('origin.onnx', 'public/assets/origin.bin', weight_type=QuantType.QUInt8)
```

The ≥0.9 synthetic-class flag is an uncalibrated review cue. No autonomous quality or payment approval. Features sent alongside shared previews can be manipulated by the client. The server independently checks preview hashes, capture receipts where required, inspection sign-off, reviewer role, revisions, holds and ledger amounts. An invoice reference is unique within a project. Set a project budget to enforce a spending ceiling in addition to work-order and funded limits. Invitations are bearer credentials, and the manager distributes them. Production separation of human identities requires independent authentication and provisioning. Do not use this demonstration for real disbursements.

## Shared work and persistence

Use the same shared project across roles. Schedule the assignment as Project Manager. The assigned vendor can open the matching work from the dashboard. Submitting the three evidence stages adds one item to the inspection queue. The server reads the same revision for all roles. Inspector verification clears the quality gate. Holds, funding and all enabled payment approvals still apply. The dashboard polls every two seconds while visible and idle. Closing editing dialogs allows pending updates to appear.

Reopen the original invitation via Resume a shared project or use the vendor account. Signing out removes the session credential. Shared submissions and decisions remain in the project database. Unsubmitted field captures require Save on this device. Practice roles use tab-scoped storage with IndexedDB for large photos. Allow a save to complete before refreshing. Practice is separate from shared work and does not reserve field space.

Field locks compare GPS circles and time windows across projects. Occupancy continues through review and rework. Starting a later shift remains blocked while the previous crew occupies the same area. The stage findings use YOLO detections for scene context and the optional construction model for equipment. A missing object is inconclusive.
