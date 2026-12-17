import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { ChevronLeft, Sparkles } from 'lucide-react-native';
import BottomSheet from './BottomSheet.js';
import { Button, Chip, ErrorNote, Loading } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { TemplatePreview } from './Templates.js';
import { categoryLabels, cleanValue, prefill, renderTemplate, segmentsOf } from './templateParts.js';

const categories = [['all', 'All'], ['UTILITY', 'Utility'], ['MARKETING', 'Marketing']];

function PickerRow({ item, first, onPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [local.row, !first && local.rowDivider, pressed && { backgroundColor: colors.wash }]}>
      <View style={local.rowHead}>
        <Text style={local.rowName} numberOfLines={1}>{item.displayName}</Text>
        <Text style={local.rowCategory}>{categoryLabels[item.category] ?? item.category}</Text>
      </View>
      <Text style={local.rowBody} numberOfLines={2}>
        {segmentsOf(item.body).map((part, index) => (
          <Text key={index} style={part.variable ? local.rowVariable : undefined}>{part.text}</Text>
        ))}
      </Text>
    </Pressable>
  );
}

export default function TemplatePicker({ visible, api, path, recipient, onClose, onSend }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const [templates, setTemplates] = useState(null);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [chosen, setChosen] = useState(null);
  const [known, setKnown] = useState({});
  const [values, setValues] = useState([]);

  useEffect(() => {
    if (!visible) return undefined;
    let active = true;
    setChosen(null);
    setSearch('');
    setError(null);
    api('/templates')
      .then((data) => { if (active) setTemplates(data.items.filter((item) => item.sendable)); })
      .catch((err) => { if (active) setError(err.message); });
    api(`${path}/template-fill`)
      .then((data) => { if (active) setKnown(data); })
      .catch(() => {});
    return () => { active = false; };
  }, [visible, api, path]);

  const shown = useMemo(() => (templates ?? []).filter((item) => (category === 'all' || item.category === category) &&
    (!search.trim() || `${item.displayName} ${item.body}`.toLowerCase().includes(search.trim().toLowerCase()))), [templates, category, search]);

  function choose(item) {
    setChosen(item);
    setValues(prefill(item, known));
  }

  const cleaned = values.map(cleanValue);
  const missing = chosen ? chosen.variables.findIndex((_, index) => !cleaned[index]) : -1;

  function send() {
    onSend({ template: chosen, values: cleaned, text: renderTemplate(chosen.body, cleaned) });
  }

  return (
    <BottomSheet visible={visible} title={chosen ? chosen.displayName : 'Choose a template'} onClose={onClose}>
      {!chosen ? (
        <View style={local.page}>
          <TextInput style={local.search} value={search} onChangeText={setSearch} placeholder="Search templates"
            placeholderTextColor={colors.muted} accessibilityLabel="Search templates" autoCorrect={false} />
          <View style={local.chips}>
            {categories.map(([key, label]) => <Chip key={key} label={label} active={category === key} onPress={() => setCategory(key)} />)}
          </View>
          <ErrorNote error={error} />
          {!templates && !error ? <Loading /> : (
            <ScrollView style={local.list} keyboardShouldPersistTaps="handled">
              {shown.map((item, index) => <PickerRow key={item.id} item={item} first={index === 0} onPress={() => choose(item)} />)}
              {templates && !shown.length && (
                <Text style={local.empty}>
                  {templates.length ? 'No matching templates.' : 'No approved templates yet. Make one under More, Templates.'}
                </Text>
              )}
            </ScrollView>
          )}
        </View>
      ) : (
        <ScrollView style={local.list} contentContainerStyle={local.page} keyboardShouldPersistTaps="handled">
          <Pressable accessibilityRole="button" onPress={() => setChosen(null)} hitSlop={8} style={local.back}>
            <ChevronLeft size={18} color={colors.tealText} strokeWidth={2.4} />
            <Text style={local.backText}>All templates</Text>
          </Pressable>
          {chosen.variables.map((variable, index) => {
            const auto = variable.fill && known[variable.fill] && values[index] === known[variable.fill];
            return (
              <View key={index} style={{ gap: 6 }}>
                <View style={local.fieldHead}>
                  <Text style={local.fieldLabel}>{`{{${index + 1}}} ${variable.label}`}</Text>
                  {auto && (
                    <View style={local.auto}>
                      <Sparkles size={12} color={colors.tealText} strokeWidth={2.2} />
                      <Text style={local.autoText}>From lead</Text>
                    </View>
                  )}
                </View>
                <TextInput style={[local.input, !cleaned[index] && local.inputMissing]} value={values[index]} maxLength={200}
                  onChangeText={(text) => setValues((current) => current.map((value, position) => (position === index ? text : value)))}
                  placeholder={variable.example ? `For example, ${variable.example}` : variable.label}
                  placeholderTextColor={colors.muted} accessibilityLabel={variable.label} />
              </View>
            );
          })}
          <TemplatePreview name={chosen.displayName} body={chosen.body} values={cleaned} footer={chosen.footer} buttons={chosen.buttons} />
          {missing >= 0 && <Text style={local.warning}>Fill in {chosen.variables[missing].label.toLowerCase()} to send</Text>}
          <Button title={recipient ? `Send to ${recipient}` : 'Send template'} disabled={missing >= 0} onPress={send} />
        </ScrollView>
      )}
    </BottomSheet>
  );
}

const makeLocal = (colors) => ({
  page: { gap: 12, paddingBottom: 8 },
  list: { maxHeight: 460 },
  search: {
    height: 42, borderRadius: 14, backgroundColor: colors.canvas, paddingHorizontal: 12, fontSize: 14, color: colors.ink,
  },
  chips: { flexDirection: 'row', gap: 6 },
  row: { paddingVertical: 12, paddingHorizontal: 4, gap: 4 },
  rowDivider: { borderTopWidth: 1, borderColor: colors.tile },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowName: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '700' },
  rowCategory: { color: colors.muted, fontSize: 12 },
  rowBody: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  rowVariable: { color: colors.tealText, backgroundColor: colors.wash, fontWeight: '700' },
  empty: { color: colors.muted, fontSize: 14, textAlign: 'center', paddingVertical: 24, lineHeight: 20 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start' },
  backText: { color: colors.tealText, fontSize: 14, fontWeight: '700' },
  fieldHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fieldLabel: { color: colors.chipText, fontSize: 12.5, fontWeight: '700', flexShrink: 1 },
  auto: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  autoText: { color: colors.tealText, fontSize: 11, fontWeight: '700' },
  input: {
    height: 44, borderRadius: 12, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.paper,
    paddingHorizontal: 12, fontSize: 14.5, color: colors.ink,
  },
  inputMissing: { borderColor: colors.alert },
  warning: { color: colors.amberText, fontSize: 12.5, fontWeight: '600' },
});
