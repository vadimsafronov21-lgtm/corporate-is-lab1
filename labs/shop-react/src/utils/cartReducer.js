// Дополнительное задание 0.5: чистый редьюсер. Основная версия App использует useState.
export function cartReducer(state, action) {
  switch (action.type) {
    case "add": {
      const found = state.find((row) => row.productId === action.productId);
      if ((found?.quantity || 0) >= action.stock) return state;
      return found
        ? state.map((row) =>
            row.productId === action.productId
              ? { ...row, quantity: row.quantity + 1 }
              : row,
          )
        : [...state, { productId: action.productId, quantity: 1 }];
    }
    case "remove":
      return state.filter((row) => row.productId !== action.productId);
    case "clear":
      return [];
    case "set":
      return state.map((row) =>
        row.productId === action.productId
          ? {
              ...row,
              quantity: Math.min(
                action.stock,
                Math.max(1, Number(action.quantity) || 1),
              ),
            }
          : row,
      );
    default:
      return state;
  }
}
