import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { SCENE_CSS, SCENE_SVGS } from './scenes.generated';

// The class typings default P to undefined, which makes every prop `never`.
const SceneView = WebView<object>;

// Tokens the scene CSS reads from duo.css; scenes keep the light palette in both themes.
const TOKENS = `:root{--duo-green:#58cc02;--duo-green-shadow:#58a700;--duo-green-light:#89e219;--duo-blue:#1cb0f6;
--duo-blue-shadow:#1899d6;--duo-blue-light:#84d8ff;--duo-blue-bg:#ddf4ff;--duo-blue-dark:#2b70c9;--duo-red:#ff4b4b;
--duo-red-shadow:#ea2b2b;--duo-orange:#ff9600;--duo-orange-shadow:#cd7900;--duo-gold:#ffc800;--duo-gold-shadow:#e5a400;
--duo-purple:#ce82ff;--duo-purple-shadow:#a568cc;--duo-text:#4b4b4b;--duo-disabled:#afafaf;--duo-border:#e5e5e5;
--duo-surface:#f7f7f7;--duo-bg:#ffffff;--duo-font:'Nunito',system-ui,sans-serif}`;

const setPaused = (paused: boolean) => `(function(){var s=document.querySelector('svg');if(!s)return;
s.classList.toggle('is-paused',${paused});${paused ? 's.pauseAnimations()' : 's.unpauseAnimations()'};})();true;`;

function sceneHtml(scene: string, paused: boolean) {
  const svg = SCENE_SVGS[scene] ?? SCENE_SVGS.guess;
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>${TOKENS}html,body{margin:0;padding:0;background:transparent;overflow:hidden}svg{display:block;width:100%;height:auto}${SCENE_CSS}</style>
</head><body>${svg}<script>${setPaused(paused)}</script></body></html>`;
}

// One looping illustration of an activity step, drawn by the web app's scene code (see scripts/build-scenes.mjs).
export default function ActivityScene({ scene, label, paused }: { scene: string; label: string; paused: boolean }) {
  const ref = useRef<InstanceType<typeof SceneView>>(null);
  // the page is built once per scene; pausing later only flips the running animations
  const [pausedAtLoad] = useState(paused);
  const html = useMemo(() => sceneHtml(scene, pausedAtLoad), [scene, pausedAtLoad]);

  useEffect(() => {
    ref.current?.injectJavaScript(setPaused(paused));
  }, [paused]);

  return (
    <View style={styles.stage} pointerEvents="none" accessible accessibilityRole="image" accessibilityLabel={label}>
      <SceneView ref={ref} source={{ html }} originWhitelist={['*']} scrollEnabled={false} bounces={false}
        javaScriptEnabled style={styles.web} importantForAccessibility="no-hide-descendants"
        setSupportMultipleWindows={false}
        showsHorizontalScrollIndicator={false} showsVerticalScrollIndicator={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { width: '100%', aspectRatio: 240 / 160 },
  web: { flex: 1, backgroundColor: 'transparent' },
});
