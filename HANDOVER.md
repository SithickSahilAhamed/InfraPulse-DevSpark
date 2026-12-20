# InfraPulse · DevSpark

Continue on the existing managed Site project `appgprj_6b235028eb2c8191ae9e250bad7e846a` from its Git main branch. The interface is labelled V35. Deployment versions are numbered separately. Use the existing Site build and publishing workflow.

## Where to start

- The hosted screen is assembled from worker/field.html and scripts in public/. Account layout is in app.js, preferences.js, team.js and site-review.css.
- Practice roles keep their project in the current tab. The shared workflow uses the server in worker/team.js for project and vendor access, evidence, dependencies, inspection and simulated settlement.
- Run `node tests/team.mjs` with Node's built-in SQLite enabled. Tests use an isolated database. Use the practice project for browser checks.
- In the Inspector, Project Manager or Vendor practice workspace, open **Photo verification**. Compare the untouched sample and overlay, then choose **Scan tools & machinery**. For two photos, select **Before and after**. The inspection workflow uses Before, During and After.

## Photo review limits

- vision.js runs the packaged YOLOv8n model locally. Person counts do not establish occupation. Orange or yellow areas are colour cues only.
- site-review.js handles the scene summary, duplicate checks and camera source labels. Compare only available project records. Resizing can change file fingerprints. Server receipts cover the submitted data and reported location. They cannot rule out spoofing or prove scene authenticity.
- tool-scan.js downloads Transformers.js 3.7.2 from jsDelivr and the quantized Xenova/owlvit-base-patch32 model from Hugging Face on demand. It runs on resized RGB data in a browser worker. Allow roughly 155 MB plus runtime for first use. On failure the base scan remains available. The label list is limited to selected tools, machines and safety items. Scores from 0.12 up to 0.25 are weak candidates, excluded from counts. These are provisional display thresholds.
- Annotations are advisory. Validate against labelled field photos before relying on category accuracy. A submitted scan can be viewed by its vendor and inspector. An inspector's additional on-screen analysis of a submitted revision does not overwrite the vendor record.
- Camera and GPS require a secure context and device permission. Use fictional data in the demo. Quality approval still requires independent inspection. Payment is simulated.

## Motion layer

Run `npm run dev` or `npm run build` to compile the GSAP/ScrollTrigger entry and the lazy Three.js module into ignored `public/motion/`. After editing files in `motion/` during development, run `npm run motion` and reload. See [GSAP licensing](https://gsap.com/standard-license/). The Three.js MIT notice ships with the generated assets.

The crane, truck and scroll indicator are decorative. The 3D scene uses WebGL 2 and falls back to the original artwork. Both the system motion preference and Settings → Reduce motion disable the enhancement. Test entry, scrolling, sign-out, reduced motion, public report refresh and WebGL fallback after animation changes.

The indigo and amber interface uses inline Lucide SVGs (notice in public/assets/Lucide-LICENSE.txt). Street lights are decorative loops on a subset of rendered road lines, never live vehicle or work data. Check pause/resume, zoom, pin placement, and reduced motion after changes to public/streets.js.
