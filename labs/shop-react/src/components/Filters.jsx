export default function Filters({ value, onChange, categories, onReset }) {
  const update = (key, next) => onChange({ ...value, [key]: next });
  return (
    <div className="filters">
      <label className="search">
        Поиск
        <input
          type="search"
          placeholder="Название товара…"
          value={value.query}
          onChange={(e) => update("query", e.target.value)}
        />
      </label>
      <label>
        Категория
        <select
          value={value.category}
          onChange={(e) => update("category", e.target.value)}
        >
          <option value="">Все категории</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Сортировка
        <select
          value={value.sort}
          onChange={(e) => update("sort", e.target.value)}
        >
          <option value="default">По умолчанию</option>
          <option value="price">Сначала дешевле</option>
          <option value="-price">Сначала дороже</option>
          <option value="name">По названию</option>
        </select>
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={value.inStock}
          onChange={(e) => update("inStock", e.target.checked)}
        />
        Только в наличии
      </label>
      <button className="secondary" onClick={onReset}>
        Сбросить
      </button>
    </div>
  );
}
