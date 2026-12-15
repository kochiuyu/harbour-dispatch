# Adaptive classroom preview

Local branch only. From the repository root run the usual reviewed build with the optional local classroom step.

    python -B tools/pages/build.py ../review --adaptive

Use a new directory. The normal 82-member classroom release stays inside the reviewed tree. The extra sibling review-Adaptive.zip is for local testing. Extract everything together and open Launch.html. For browsers that restrict local files, serve the extracted folder on loopback.

## Inputs and safeguards

Use Python 3.12 with Pillow, Node and Blender 4.5. Set BLENDER to its executable if neither PATH nor the shared portable Blender installation has it. The release hashes remain mandatory for the reviewed base. This local flag does not approve or publish changes.

The adaptive stage consumes terrain-data.json, northern-chart.webp, highway-data.js and all recursive *-buildings.json packets. It rebuilds the shared index and content-addressed district scripts in new staging, runs the tower survey through Blender for 13 meshes, and merges the estuary and Hong Kong terrain with the outer regional chart for Air Taxi. Each map loads the same scripts. Fare and planner include the refreshed regional hash. The aircraft and outer chart are versioned assets. New bespoke landmarks need a model definition.

After a reviewed build, check freshness or regenerate the local ZIP without repeating Pages checks.

    python -B tools/sync/preview.py ../review/dist ../review-Adaptive.zip --check
    python -B tools/sync/preview.py ../review/dist ../review-Adaptive.zip
    python -B tools/sync/test_sync.py ../review/dist ../review-Adaptive.zip
    node tools/sync/check.cjs ../extracted

The fast path reads the checkout's dist scenery and a previously built classroom shell. Use the full build for UI, lesson or base-map changes. The manifest fingerprints the base classroom, show, conversion scripts, assets and input data plus every payload file. It checks drift and corruption, not authenticity or installed tool versions. The mutation test uses temporary inputs alongside the local archive. It relocates a tower, changes a survey height and changes terrain without editing the checkout or leaving test data in the package.

The original maps, simulation logic and controls stay available. Terrain contact and simplified façades are illustrative. Detailed tiles load near the camera and depend on device quality. The shared view does not rebuild every manually authored exterior or simulate all traffic.
