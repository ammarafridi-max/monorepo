import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { X } from 'lucide-react-native';
import { Button, Chip, ErrorNote, Loading, SearchIcon, useUiStyles } from './ui.js';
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
  title, list, filters, filter, setFilter, search, setSearch, searchLabel, emptyText, renderItem, headerAction,
}) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const [searchOpen, setSearchOpen] = useState(false);
  const { data, error, refreshing, loadingMore } = list;

  function toggleSearch() {
    if (searchOpen) setSearch('');
    setSearchOpen(!searchOpen);
  }

  return (
    <View style={styles.page}>
      <View style={local.header}>
        <View style={local.heading}>
          <Text accessibilityRole="header" style={local.title}>{title}</Text>
          {data && <Text style={local.total}>{data.total}</Text>}
          <View style={{ flex: 1 }} />
          {headerAction}
          <Pressable accessibilityRole="button" accessibilityLabel={searchOpen ? 'Close search' : `Search ${title.toLowerCase()}`}
            onPress={toggleSearch} hitSlop={8} style={local.searchButton}>
            {searchOpen ? <X size={22} color={colors.ink} strokeWidth={2} /> : <SearchIcon />}
          </Pressable>
        </View>
        {searchOpen && (
          <TextInput style={[styles.input, local.search]} value={search} onChangeText={setSearch} maxLength={100} autoFocus
            accessibilityLabel={searchLabel} placeholder={searchLabel} placeholderTextColor={colors.muted}
            autoCorrect={false} autoCapitalize="none" clearButtonMode="while-editing" />
        )}
      </View>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={local.chips}>
          {filters.map((option) => (
            <Chip key={option.key} label={option.count === undefined ? option.label : `${option.label} ${option.count}`}
              active={filter === option.key} onPress={() => setFilter(option.key)} />
          ))}
        </ScrollView>
      </View>
      {error && <View style={{ paddingHorizontal: 16, paddingTop: 8 }}><ErrorNote error={error.message} retry={list.refresh} /></View>}
      {!data && !error ? <Loading /> : (
        <FlatList
          data={data?.items ?? []} keyExtractor={(item) => item.id} keyboardShouldPersistTaps="handled"
          refreshing={refreshing} onRefresh={list.refresh}
          onEndReached={list.more} onEndReachedThreshold={0.4}
          ItemSeparatorComponent={() => <View style={local.divider} />}
          ListEmptyComponent={data && <Text style={styles.empty}>{emptyText}</Text>}
          ListFooterComponent={data?.nextPage && (
            <View style={{ padding: 16 }}>
              <Button title="Load more" secondary busy={loadingMore} onPress={list.more} />
            </View>
          )}
          renderItem={renderItem}
        />
      )}
    </View>
  );
}

const makeLocal = (colors) => ({
  header: { paddingHorizontal: 20, paddingTop: 12, gap: 12 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 28, fontWeight: '800', color: colors.ink, letterSpacing: -0.4 },
  total: { color: colors.muted, fontSize: 15, fontWeight: '600', marginTop: 6 },
  searchButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  search: { height: 44, fontSize: 15 },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingVertical: 10 },
  divider: { height: 1, backgroundColor: colors.line, marginLeft: 74, marginRight: 20 },
});
