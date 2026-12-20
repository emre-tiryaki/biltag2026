import * as Print from 'expo-print';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { Worksheet } from '../shared';
import { useTheme } from '../theme';
import { Button } from '../ui/Button';
import { Card } from '../ui/Form';
import { Screen, useBackHandler } from '../ui/Screen';
import { ErrorText, Txt } from '../ui/Text';
import { printableHtml, sheetSvg } from './sheetSvg';

export function SheetPreview({ sheet, width }: { sheet: Worksheet; width: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.paper, { borderColor: colors.border, width, height: (width * 297) / 210 }]}
      accessible accessibilityRole="image" accessibilityLabel={sheet.title}>
      <SvgXml xml={sheetSvg(sheet)} width="100%" height="100%" />
    </View>
  );
}

// Full-screen preview; the system print dialog gets only the sheet (or saves it as PDF).
export function WorksheetView({ sheet, onClose }: { sheet: Worksheet; onClose: () => void }) {
  const [error, setError] = useState('');
  useBackHandler(onClose);

  async function print() {
    setError('');
    try {
      await Print.printAsync({ html: printableHtml(sheet) });
    } catch {
      setError('Yazdırma açılamadı. Tekrar dener misin?');
    }
  }

  return (
    <Screen>
      <Txt variant="title" style={styles.title}>{sheet.title}</Txt>
      <Card style={styles.note}><Txt>💡 {sheet.note}</Txt></Card>
      <View style={styles.center}><SheetPreview sheet={sheet} width={300} /></View>
      {error !== '' && <ErrorText>{error}</ErrorText>}
      <Button title="Yazdır" icon="🖨️" onPress={print} />
      <Button title="Kapat" variant="ghost" onPress={onClose} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: 16 },
  note: { marginBottom: 16 },
  center: { alignItems: 'center', marginBottom: 16 },
  paper: { borderWidth: 2, borderRadius: 8, overflow: 'hidden', backgroundColor: '#fff' },
});
