# InfraPulse · Use case 2

## Three-minute rehearsal

Use the practice project in **one tab**. Switch roles by signing out. Keep the tab open and use fictional information. The practice illustrations and readings have no field validity.

1. **Project Manager** · Select PIN 400001, A1 East Lane. Schedule the work and try the conflicting allocation. Show the responsible vendor, reserved window and downstream dependency.
2. **Vendor A** · Start trenching, use the sample images, analyze all three stages and submit. Explain that field projects additionally enforce shift, location and capture rules.
3. **Inspector** · Compare the images. Expand AI scene review and select a stage. Try the road mask and relative depth. If the network is unavailable, skip the optional models. Verify the checklist and try 899 mm against the demo minimum of 900 mm. Show the refusal. Enter the simulated 900 mm reading and sign off. Show the next vendor's eligibility.
4. **Citizen and Finance** · Report a discrepancy against the verified activity before settlement. Show the investigation hold in Finance. Switch to Inspector, resolve the fictional report with a reason, then return to Finance to record simulated settlement. No money moves.

## Shared project extensions

- Link a second project you manage in Command centre. Filter by PIN. Overlapping circular zones and intersecting reservation windows show the vendor names and common interval in IST. Filters limit which projects are compared. Warnings across linked projects are advisory. Booking enforcement operates within each project. No global PIN registry is connected.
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
