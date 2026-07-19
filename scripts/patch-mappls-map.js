const fs = require('fs');
const path = require('path');

const mapViewFile = path.join(
  __dirname,
  '..',
  'node_modules',
  'mappls-map-react-native',
  'android',
  'src',
  'main',
  'java',
  'com',
  'mappls',
  'sdk',
  'maps',
  'rctmgl',
  'components',
  'mapview',
  'RCTMGLMapView.java',
);

const eventEmitterFile = path.join(
  __dirname,
  '..',
  'node_modules',
  'mappls-map-react-native',
  'android',
  'src',
  'main',
  'java',
  'com',
  'mappls',
  'sdk',
  'maps',
  'rctmgl',
  'components',
  'AbstractEventEmitter.java',
);

if (fs.existsSync(mapViewFile)) {
  const source = fs.readFileSync(mapViewFile, 'utf8');
  const original = `        mContext = context;
        onCreate(null);
        onStart();
        onResume();
        getMapAsync(this);
        getMapReinit(this);

        mManager = manager;`;
  const fixed = `        mContext = context;
        // Map callbacks may run synchronously during initialization. Assign the
        // manager first so onMapError and other callbacks cannot dereference null.
        mManager = manager;
        onCreate(null);
        onStart();
        onResume();
        getMapAsync(this);
        getMapReinit(this);`;

  if (source.includes(original)) {
    fs.writeFileSync(mapViewFile, source.replace(original, fixed));
  }
}

if (fs.existsSync(eventEmitterFile)) {
  const source = fs.readFileSync(eventEmitterFile, 'utf8');
  const original = `        mRateLimitedEvents.put(eventCacheKey, System.currentTimeMillis());
        mEventDispatcher.dispatchEvent(new AbstractEvent(event.getID(), event.getKey(), event.canCoalesce(), event.toJSON()));`;
  const fixed = `        mRateLimitedEvents.put(eventCacheKey, System.currentTimeMillis());
        EventDispatcher dispatcher = mEventDispatcher;
        if (dispatcher == null) {
            dispatcher = UIManagerHelper.getEventDispatcherForReactTag(mRCTAppContext, event.getID());
        }
        // Fabric can deliver a synchronous native map callback before the view
        // has been mounted and an event dispatcher exists. Drop that early event.
        if (dispatcher != null) {
            dispatcher.dispatchEvent(new AbstractEvent(event.getID(), event.getKey(), event.canCoalesce(), event.toJSON()));
        }`;

  if (source.includes(original)) {
    fs.writeFileSync(eventEmitterFile, source.replace(original, fixed));
  }
}
