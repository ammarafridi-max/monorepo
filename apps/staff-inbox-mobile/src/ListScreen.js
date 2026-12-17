import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { ListFilter, X } from 'lucide-react-native';
import { Button, CardCell, ErrorNote, Loading, SearchIcon, useUiStyles } from './ui.js';
import { useBottomInset } from './layout.js';
import FilterModal, { filtersActive } from './FilterModal.js';
import { useStyles, useTheme } from './theme.js';

export function useDebounced(value, delay = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

export default function ListScreen({
  title, list, filters, filter, setFilter, filterLabel = 'Status', filterGroups, filterValues, filterDefaults, setFilterValues,
  dateRange = false, search, setSearch, searchLabel, emptyText, renderItem, headerAction, inset = 74, subtitle, chips, carded = false,
}) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const [searchOpen, setSearchOpen] = useState(false);
  const bottomInset = useBottomInset();
  const [filterOpen, setFilterOpen] = useState(false);
  const groups = filterGroups ?? (filters ? [{ key: 'filter', label: filterLabel, options: filters }] : []);
  const values = filterValues ?? { filter };
  const defaults = filterDefaults ?? { filter: filters?.[0]?.key };
  const filtered = filtersActive(groups, values, defaults);
  const { data, error, refreshing, loadingMore } = list;

  function toggleSearch() {
    if (searchOpen) setSearch('');
    setSearchOpen(!searchOpen);
  }

  function apply(next) {
    setFilterOpen(false);
    if (setFilterValues) setFilterValues(next);
    else setFilter(next.filter);
  }

  return (
    <View style={styles.page}>
      <View style={local.header}>
        <View style={local.heading}>
          <View>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            {subtitle ? <Text style={local.subtitle}>{subtitle}</Text> : null}
          </View>
          {data && subtitle === undefined && <Text style={local.total}>{data.total}</Text>}
          <View style={{ flex: 1 }} />
          {headerAction}
          <View style={local.icons}>
            {groups.length > 0 && (
              <Pressable accessibilityRole="button" accessibilityLabel={`Filter ${title.toLowerCase()}${filtered ? ', filters on' : ''}`}
                onPress={() => setFilterOpen(true)} hitSlop={10} style={local.iconButton}>
                <ListFilter size={19} color={filtered ? colors.tealText : colors.ink} strokeWidth={2} />
                {filtered && <View style={local.dot} />}
              </Pressable>
            )}
            <Pressable accessibilityRole="button" accessibilityLabel={searchOpen ? 'Close search' : `Search ${title.toLowerCase()}`}
              onPress={toggleSearch} hitSlop={10} style={local.iconButton}>
              {searchOpen ? <X size={19} color={colors.ink} strokeWidth={2} /> : <SearchIcon size={19} />}
            </Pressable>
          </View>
        </View>
        {searchOpen && (
          <TextInput style={[styles.input, local.search]} value={search} onChangeText={setSearch} maxLength={100} autoFocus
            accessibilityLabel={searchLabel} placeholder={searchLabel} placeholderTextColor={colors.muted}
            autoCorrect={false} autoCapitalize="none" clearButtonMode="while-editing" />
        )}
        {chips && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={local.chipRow}>{chips}</ScrollView>
        )}
      </View>
      <FilterModal visible={filterOpen} groups={groups} values={values} defaults={defaults} dateRange={dateRange}
        onApply={apply} onClose={() => setFilterOpen(false)} />
      {error && <View style={{ paddingHorizontal: 16, paddingTop: 8 }}><ErrorNote error={error.message} retry={list.refresh} /></View>}
      {!data && !error ? <Loading /> : (
        <FlatList
          data={data?.items ?? []} keyExtractor={(item) => item.id} keyboardShouldPersistTaps="handled"
          refreshing={refreshing} onRefresh={list.refresh}
          contentContainerStyle={carded ? [local.cards, { paddingBottom: bottomInset + 8 }] : { paddingBottom: bottomInset }}
          onEndReached={list.more} onEndReachedThreshold={0.4}
          ItemSeparatorComponent={() => (carded
            ? <View style={local.cardGap}><View style={[local.divider, local.cardDivider]} /></View>
            : <View style={[local.divider, { marginLeft: inset }]} />)}
          ListEmptyComponent={data && <Text style={styles.empty}>{emptyText}</Text>}
          ListFooterComponent={data?.nextPage && (
            <View style={{ padding: 16 }}>
              <Button title="Load more" secondary busy={loadingMore} onPress={list.more} />
            </View>
          )}
          renderItem={carded
            ? (entry) => <CardCell index={entry.index} count={data?.items?.length ?? 0}>{renderItem(entry)}</CardCell>
            : renderItem}
        />
      )}
    </View>
  );
}

const makeLocal = (colors) => ({
  header: { paddingHorizontal: 20, paddingTop: 12, gap: 12 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  total: { color: colors.muted, fontSize: 15, fontWeight: '600', marginTop: 6 },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 1 },
  chipRow: { gap: 6, paddingBottom: 4 },
  cards: { paddingHorizontal: 12, paddingTop: 8 },
  cardGap: { backgroundColor: colors.paper },
  cardDivider: { marginLeft: 16, marginRight: 16, backgroundColor: colors.tile },
  icons: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: {
    width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line,
  },
  search: { height: 44, fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dot: { position: 'absolute', top: 7, right: 7, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.teal },
  divider: { height: 1, backgroundColor: colors.line, marginLeft: 74, marginRight: 20 },
});
