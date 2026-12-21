// Built-in copy of the six original scanners (generated from the backend
// Utils/defaultScanners.js). Used for the demo account and as the fallback
// when the backend has never been reached.
export const DEFAULT_SCANNERS = [
  {
    "key": "rotate",
    "title": "Rotate",
    "description": "Control card rotation",
    "icon": "RotateCw",
    "accent": "blue",
    "preview": "rotate",
    "previewImage": "",
    "order": 1,
    "engine": "aruco-rotation",
    "config": {
      "stableFrames": 5,
      "lostFrames": 12,
      "detectInterval": 80,
      "maxWidth": 960,
      "markerIds": [
        1,
        2
      ],
      "referenceAngle": 45,
      "bucketSize": 90,
      "message": {
        "type": "CARD_ROTATION",
        "field": "rotation"
      },
      "logScans": true
    },
    "minAppVersion": "1.0.0",
    "enabled": true,
    "updateRequired": false
  },
  {
    "key": "sequence",
    "title": "Sequence",
    "description": "Detect card sequences",
    "icon": "ListOrdered",
    "accent": "cyan",
    "preview": "sequence",
    "previewImage": "",
    "order": 2,
    "engine": "aruco-sequence",
    "config": {
      "stableFrames": 5,
      "lostFrames": 12,
      "detectInterval": 80,
      "maxWidth": 960,
      "markerIds": [
        1,
        2,
        3
      ],
      "message": {
        "type": "SEQUENCE",
        "field": "sequence"
      },
      "logScans": true
    },
    "minAppVersion": "1.0.0",
    "enabled": true,
    "updateRequired": false
  },
  {
    "key": "equalizer",
    "title": "Equalizer",
    "description": "Control equalizer actions",
    "icon": "SlidersHorizontal",
    "accent": "violet",
    "preview": "equalizer",
    "previewImage": "",
    "order": 3,
    "engine": "aruco-position",
    "config": {
      "stableFrames": 5,
      "lostFrames": 12,
      "detectInterval": 50,
      "maxWidth": 960,
      "markerIds": [
        1,
        2
      ],
      "lineY": 0.5,
      "aboveValue": "123",
      "belowValue": "132",
      "showLine": true,
      "message": {
        "type": "CARD_ROTATION",
        "field": "rotation"
      },
      "logScans": true
    },
    "minAppVersion": "1.0.0",
    "enabled": true,
    "updateRequired": false
  },
  {
    "key": "remove",
    "title": "Remove",
    "description": "Remove detected cards",
    "icon": "Minus",
    "accent": "rose",
    "preview": "remove",
    "previewImage": "",
    "order": 4,
    "engine": "aruco-missing",
    "config": {
      "stableFrames": 5,
      "lostFrames": 12,
      "detectInterval": 80,
      "maxWidth": 960,
      "markerIds": [
        1,
        2,
        3
      ],
      "sequenceByMissing": {
        "1": "123",
        "2": "231",
        "3": "321"
      },
      "message": {
        "type": "SEQUENCE",
        "field": "sequence"
      },
      "logScans": true
    },
    "minAppVersion": "1.0.0",
    "enabled": true,
    "updateRequired": false
  },
  {
    "key": "animation",
    "title": "Animation",
    "description": "Control animated actions",
    "icon": "Play",
    "accent": "amber",
    "preview": "animation",
    "previewImage": "",
    "order": 5,
    "engine": "animation",
    "config": {
      "markerId": 1,
      "logScans": true
    },
    "minAppVersion": "1.0.0",
    "enabled": true,
    "updateRequired": false
  },
  {
    "key": "puzzle",
    "title": "Puzzle",
    "description": "Sequence puzzle detection",
    "icon": "Puzzle",
    "accent": "emerald",
    "preview": "card",
    "previewImage": "",
    "order": 6,
    "engine": "aruco-layout",
    "config": {
      "stableFrames": 8,
      "detectInterval": 0,
      "maxWidth": 960,
      "topId": 1,
      "bottomLeftId": 2,
      "bottomRightId": 3,
      "message": {
        "type": "MARKERS_JOINED",
        "field": "value"
      },
      "successValue": 1,
      "logScans": true
    },
    "minAppVersion": "1.0.0",
    "enabled": true,
    "updateRequired": false
  }
];
