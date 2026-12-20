# vendor

Put `three.min.js` (three.js **r128**) here so the game runs without a CDN:

    curl -L -o vendor/three.min.js https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js

Until it's here, `index.html` falls back to loading the same file from cdnjs.
