import { useEffect, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { request } from "../../api";
import type { Category, Page, Product } from "../../types";
import { money } from "../../domain";
import { Button, Message, ProductImage, colors, styles } from "../../ui";
export default function Catalog() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [count, setCount] = useState(0);
  const [reload, setReload] = useState(0);
  const generation = useRef(0);
  const pending = useRef(false);
  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => {
    request<Category[]>("catalog/categories/")
      .then(setCategories)
      .catch((e) => setError(e.message));
  }, [reload]);
  useEffect(() => {
    let alive = true;
    const id = ++generation.current;
    pending.current = true;
    // A changed remote query resets the previous resource before fetching it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBusy(true);
    setError("");
    setItems([]);
    setPage(1);
    setMore(false);
    request<Page<Product>>(
      `catalog/products/?search=${encodeURIComponent(query)}&category=${category}&page=1`,
    )
      .then((data) => {
        if (alive && id === generation.current) {
          setItems(data.results);
          setMore(!!data.next);
          setCount(data.count);
        }
      })
      .catch((e) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) {
          pending.current = false;
          setBusy(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [query, category, reload]);
  async function next() {
    if (!more || pending.current || error) return;
    pending.current = true;
    setBusy(true);
    const id = generation.current;
    try {
      const data = await request<Page<Product>>(
        `catalog/products/?search=${encodeURIComponent(query)}&category=${category}&page=${page + 1}`,
      );
      if (id === generation.current) {
        setItems((old) => [
          ...old,
          ...data.results.filter((x) => !old.some((y) => y.id === x.id)),
        ]);
        setPage((p) => p + 1);
        setMore(!!data.next);
      }
    } catch (e) {
      if (id === generation.current)
        setError(e instanceof Error ? e.message : "Ошибка загрузки");
    } finally {
      if (id === generation.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  }
  return (
    <View style={styles.screen}>
      <FlatList
        data={items}
        keyExtractor={(x) => String(x.id)}
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshing={busy && page === 1}
        onRefresh={() => setReload((x) => x + 1)}
        onEndReached={next}
        onEndReachedThreshold={0.35}
        ListHeaderComponent={
          <View style={{ gap: 14, marginBottom: 16 }}>
            <Text style={styles.title}>Найди своё</Text>
            <Text style={styles.muted}>
              Техника для учёбы, работы и новых идей
            </Text>
            <TextInput
              style={styles.input}
              accessibilityLabel="Поиск товаров"
              placeholder="Поиск по названию и описанию"
              value={search}
              onChangeText={setSearch}
              clearButtonMode="while-editing"
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {[
                { id: "", name: "Все" },
                ...categories.map((c) => ({ id: String(c.id), name: c.name })),
              ].map((c) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: category === c.id }}
                  key={c.id}
                  onPress={() => setCategory(c.id)}
                  style={[
                    styles.card,
                    {
                      padding: 12,
                      backgroundColor:
                        category === c.id ? colors.green : "#fff",
                    },
                  ]}
                >
                  <Text
                    style={{ color: category === c.id ? "#fff" : colors.ink }}
                  >
                    {c.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <Text style={styles.muted}>Найдено: {count}</Text>
            {error ? (
              <>
                <Message error={error} />
                <Button
                  title="Повторить с первой страницы"
                  onPress={() => setReload((x) => x + 1)}
                />
              </>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Открыть ${item.name}`}
            onPress={() => router.push(`/product/${item.id}`)}
            style={styles.card}
          >
            <ProductImage uri={item.image} />
            <Text style={styles.muted}>{item.category_name}</Text>
            <Text style={styles.heading}>{item.name}</Text>
            <Text style={styles.heading}>{money(item.price)}</Text>
            {item.old_price ? (
              <Text
                style={[styles.muted, { textDecorationLine: "line-through" }]}
              >
                {money(item.old_price)}
              </Text>
            ) : null}
            <Text style={styles.muted}>
              {item.stock > 0 ? `В наличии: ${item.stock}` : "Нет в наличии"}
            </Text>
          </Pressable>
        )}
        ListEmptyComponent={
          !busy && !error ? (
            <Text style={styles.text}>
              Ничего не найдено. Измените поиск или категорию.
            </Text>
          ) : undefined
        }
        ListFooterComponent={
          busy ? (
            <Message loading />
          ) : more && !error ? (
            <Button title="Ещё товары" onPress={next} />
          ) : undefined
        }
      />
    </View>
  );
}
