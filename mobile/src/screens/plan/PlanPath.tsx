import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { todayIso, weekday } from '../../dates';
import { radius, useTheme } from '../../theme';
import { useReducedMotion } from '../../ui/motion';
import { Txt } from '../../ui/Text';
import { iconOf } from '../DevelopmentAssessment';
import { finishedCount, type PlanDay } from './types';

// zigzag offsets of the day nodes, like a winding path
const PATH_OFFSETS = [0, 56, 84, 56, 0, -56, -84];
// branches drawn per day node; more finished activities only fill it up to here
const MAX_BRANCHES = 8;
const NODE_LIP = 6;

export default function PlanPath({ days, onStart, onMore }: {
  days: PlanDay[]; onStart: (day: PlanDay) => void; onMore: (day: PlanDay) => void;
}) {
  const today = todayIso();
  return (
    <View style={styles.path} accessibilityRole="list">
      {days.map((day, i) => {
        // a future day opens once the day before it is finished (keep in sync with openDay in the backend)
        const locked = day.date > today && !day.activity && i > 0 && finishedCount(days[i - 1]) === 0;
        return (
          <DayStep key={day.date} day={day} locked={locked} isToday={day.date === today}
            offset={PATH_OFFSETS[i % PATH_OFFSETS.length]} onStart={() => onStart(day)} onMore={() => onMore(day)} />
        );
      })}
    </View>
  );
}

function DayStep({ day, locked, isToday, offset, onStart, onMore }: {
  day: PlanDay; locked: boolean; isToday: boolean; offset: number; onStart: () => void; onMore: () => void;
}) {
  const { colors } = useTheme();
  const state = day.feedback ? 'done' : locked ? 'locked' : 'open';
  const finished = finishedCount(day);
  const tone = state === 'done' ? { face: colors.gold, lip: colors.goldShadow }
    : state === 'locked' ? { face: colors.border, lip: colors.disabled } : { face: colors.green, lip: colors.greenShadow };
  const label = `${weekday(day.date)}, ${day.domain}${locked ? ', kilitli' : day.feedback ? ', tamamlandı' : ''}${finished ? `, ${finished} etkinlik bitti` : ''}`;

  return (
    <View style={[styles.step, { transform: [{ translateX: offset }] }]}>
      {isToday && !day.feedback && <StartBubble />}
      <View style={styles.tree}>
        {Array.from({ length: Math.min(finished, MAX_BRANCHES) }, (_, k) => <Branch key={k} index={k} />)}
        <Pressable onPress={onStart} disabled={locked} accessibilityRole="button" accessibilityLabel={label}
          accessibilityState={{ disabled: locked }} style={styles.nodeWrap}>
          {({ pressed }) => (
            <>
              <View style={[styles.node, styles.nodeLip, { backgroundColor: tone.lip }]} />
              <View style={[styles.node, { backgroundColor: tone.face }, pressed && !locked && { transform: [{ translateY: NODE_LIP }] }]}>
                <Txt weight={900} style={[styles.nodeIcon, { color: colors.onColor }]}>
                  {state === 'done' ? '✓' : locked ? '🔒' : iconOf(day.domain)}
                </Txt>
              </View>
            </>
          )}
        </Pressable>
      </View>
      <Txt weight={800} style={[styles.label, { color: isToday ? colors.greenInk : colors.text }]}>{isToday ? 'Bugün' : weekday(day.date)}</Txt>
      <Txt variant="small" style={styles.domain}>{day.domain}</Txt>
      {day.feedback && (
        <Pressable onPress={onMore} accessibilityRole="button" hitSlop={4}
          style={({ pressed }) => [styles.more, { borderColor: colors.border, backgroundColor: colors.bg, borderBottomWidth: pressed ? 2 : 4 }]}>
          <Txt weight={800} style={{ color: colors.blue, fontSize: 13, letterSpacing: 0.8 }}>+ BİR ETKİNLİK DAHA</Txt>
        </Pressable>
      )}
    </View>
  );
}

// "Başla!" bobbing over today's node.
function StartBubble() {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [bob] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(bob, { toValue: -4, duration: 600, useNativeDriver: true }),
      Animated.timing(bob, { toValue: 0, duration: 600, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [bob, reduced]);
  return (
    <Animated.View style={[styles.bubble, { borderColor: colors.border, backgroundColor: colors.bg, transform: [{ translateY: bob }] }]}>
      <Txt weight={800} style={{ color: colors.green, letterSpacing: 0.8 }}>BAŞLA!</Txt>
    </Animated.View>
  );
}

// One finished activity grows one branch with a leaf, alternating sides and climbing up.
function Branch({ index }: { index: number }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [grow] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return grow.setValue(1);
    Animated.spring(grow, { toValue: 1, useNativeDriver: true, friction: 5 }).start();
  }, [grow, reduced]);
  const level = Math.floor(index / 2);
  const left = index % 2 === 0;
  const rotate = left ? 192 + level * 10 : -12 - level * 10;
  const width = 52 + level * 8;
  return (
    <Animated.View pointerEvents="none" style={[styles.branch, {
      width, top: 30 - level * 9, backgroundColor: colors.greenShadow,
      transform: [{ rotate: `${rotate}deg` }, { scaleX: grow }],
    }]}>
      <View style={[styles.leaf, { backgroundColor: colors.green }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  path: { alignItems: 'center', gap: 36, paddingTop: 24, paddingBottom: 16 },
  step: { alignItems: 'center', gap: 2 },
  tree: { width: 72, height: 70, alignItems: 'center' },
  nodeWrap: { width: 72, height: 64 + NODE_LIP, zIndex: 1 },
  node: { position: 'absolute', top: 0, width: 72, height: 64, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  nodeLip: { top: NODE_LIP },
  nodeIcon: { fontSize: 28, lineHeight: 36 },
  label: { marginTop: 6 },
  domain: { fontSize: 13 },
  more: { marginTop: 6, borderWidth: 2, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 6, minHeight: 36, justifyContent: 'center' },
  bubble: { position: 'absolute', top: -44, zIndex: 2, borderWidth: 2, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 4 },
  branch: { position: 'absolute', left: 36, height: 6, borderRadius: radius.pill, transformOrigin: 'left center', zIndex: 0 },
  leaf: { position: 'absolute', right: -14, top: -8, width: 20, height: 14, borderTopRightRadius: 14, borderBottomLeftRadius: 14 },
});
