import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { TextButton } from './ui.js';
import { useStyles, useTheme } from './theme.js';

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const weekdays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function parseDay(value) {
  if (!value) return null;
  const [year, month, day] = value.split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day) : null;
}

export function dayString(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const sameDay = (left, right) => Boolean(left && right) && dayString(left) === dayString(right);

function cellsOf(year, month) {
  const cells = Array(new Date(year, month, 1).getDay()).fill(null);
  const days = new Date(year, month + 1, 0).getDate();
  for (let day = 1; day <= days; day += 1) cells.push(new Date(year, month, day));
  while (cells.length % 7) cells.push(null);
  return cells;
}

export default function Calendar({ title, value, minDate, maxDate, onChange, onCancel }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const selected = parseDay(value);
  const minimum = parseDay(minDate);
  const maximum = parseDay(maxDate);
  const base = selected ?? maximum ?? new Date();
  const [year, setYear] = useState(base.getFullYear());
  const [month, setMonth] = useState(base.getMonth());
  const [mode, setMode] = useState('calendar');
  const today = new Date();

  const disabled = (date) => (minimum && date < minimum) || (maximum && date > maximum);
  const canGoBack = !minimum || new Date(year, month, 0) >= minimum;
  const canGoForward = !maximum || new Date(year, month + 1, 1) <= maximum;
  const shift = (step) => {
    const next = new Date(year, month + step, 1);
    setYear(next.getFullYear());
    setMonth(next.getMonth());
  };
  const thisYear = today.getFullYear();
  const years = [];
  for (let entry = minimum?.getFullYear() ?? thisYear - 10; entry <= (maximum?.getFullYear() ?? thisYear + 5); entry += 1) years.push(entry);

  return (
    <View style={{ gap: 10 }}>
      {title && <Text style={local.label}>{title}</Text>}
      <View style={local.head}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" disabled={!canGoBack || mode !== 'calendar'}
          onPress={() => shift(-1)} hitSlop={8} style={[local.arrow, (!canGoBack || mode !== 'calendar') && local.faded]}>
          <ChevronLeft size={17} color={colors.ink} strokeWidth={2.2} />
        </Pressable>
        {mode === 'calendar' ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`${months[month]} ${year}. Choose another month or year`}
            onPress={() => setMode('year')} style={local.headButton}>
            <Text style={local.headText}>{months[month]} {year}</Text>
            <ChevronDown size={14} color={colors.muted} strokeWidth={2.2} />
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => setMode('calendar')} style={local.headButton}>
            <Text style={[local.headText, { color: colors.tealText }]}>Back to calendar</Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel="Next month" disabled={!canGoForward || mode !== 'calendar'}
          onPress={() => shift(1)} hitSlop={8} style={[local.arrow, (!canGoForward || mode !== 'calendar') && local.faded]}>
          <ChevronRight size={17} color={colors.ink} strokeWidth={2.2} />
        </Pressable>
      </View>

      {mode === 'year' && (
        <ScrollView style={{ maxHeight: 240 }}>
          <View style={local.grid}>
            {years.map((entry) => (
              <Pressable key={entry} accessibilityRole="button" accessibilityState={{ selected: entry === year }}
                onPress={() => { setYear(entry); setMode('month'); }} style={[local.option, local.quarter, entry === year && local.active]}>
                <Text style={[local.optionText, entry === year && local.activeText]}>{entry}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}

      {mode === 'month' && (
        <View style={local.grid}>
          {months.map((name, index) => (
            <Pressable key={name} accessibilityRole="button" accessibilityState={{ selected: index === month }}
              onPress={() => { setMonth(index); setMode('calendar'); }} style={[local.option, local.third, index === month && local.active]}>
              <Text style={[local.optionText, index === month && local.activeText]}>{name.slice(0, 3)}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {mode === 'calendar' && (
        <View>
          <View style={local.week}>
            {weekdays.map((day) => <Text key={day} style={local.weekday}>{day}</Text>)}
          </View>
          <View style={local.week}>
            {cellsOf(year, month).map((date, index) => {
              if (!date) return <View key={`blank-${index}`} style={local.cell} />;
              const isSelected = sameDay(date, selected);
              const isToday = sameDay(date, today);
              const off = disabled(date);
              return (
                <View key={dayString(date)} style={local.cell}>
                  <Pressable accessibilityRole="button" accessibilityState={{ selected: isSelected, disabled: Boolean(off) }}
                    accessibilityLabel={date.toDateString()} disabled={Boolean(off)} onPress={() => onChange(dayString(date))}
                    style={[local.day, isSelected && local.active]}>
                    <Text style={[local.dayText, isToday && local.todayText, off && local.offText, isSelected && local.activeText]}>
                      {date.getDate()}
                    </Text>
                    {isToday && !isSelected && <View style={local.todayDot} />}
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      )}

      <View style={{ alignItems: 'flex-end' }}>
        <TextButton compact title="Cancel" onPress={onCancel} />
      </View>
    </View>
  );
}

const makeLocal = (colors) => ({
  label: { color: colors.muted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  head: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingBottom: 8, borderBottomWidth: 1, borderColor: colors.line,
  },
  arrow: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.canvas },
  faded: { opacity: 0.3 },
  headButton: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 8 },
  headText: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  option: { alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: 8 },
  quarter: { width: '25%' },
  third: { width: '33.33%' },
  optionText: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  week: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', color: colors.muted, fontSize: 12, fontWeight: '700', paddingVertical: 4 },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 2 },
  day: { flex: 1, borderRadius: 100, alignItems: 'center', justifyContent: 'center' },
  dayText: { color: colors.ink, fontSize: 13 },
  todayText: { color: colors.tealText, fontWeight: '800' },
  offText: { color: colors.line },
  todayDot: { position: 'absolute', bottom: 3, width: 4, height: 4, borderRadius: 2, backgroundColor: colors.teal },
  active: { backgroundColor: colors.teal },
  activeText: { color: colors.onTeal, fontWeight: '800' },
});
