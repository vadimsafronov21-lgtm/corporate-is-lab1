import { useId, Component } from "react";
import { Link } from "react-router";
export function Field({ label, error, children, ...props }) {
  const id = useId();
  return (
    <label className="field" htmlFor={id}>
      <span>{label}</span>
      {children ? (
        <select
          id={id}
          {...props}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
        >
          {children}
        </select>
      ) : (
        <input
          id={id}
          {...props}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
        />
      )}{" "}
      {error && (
        <small id={`${id}-error`} className="error">
          {Array.isArray(error) ? error.join(" ") : error}
        </small>
      )}
    </label>
  );
}
export function Failure({ error, reload }) {
  return (
    <div className="notice error" role="alert">
      <p>
        {error?.message === "Failed to fetch"
          ? "Сервер недоступен. Проверьте подключение и повторите."
          : error?.message || "Сервер недоступен."}
      </p>
      {reload && <button onClick={reload}>Повторить</button>}
    </div>
  );
}
export function Skeleton() {
  return (
    <div className="grid" role="status" aria-label="Загрузка">
      <span className="sr-only">Загрузка…</span>
      {Array.from({ length: 8 }, (_, i) => (
        <div className="skeleton" key={i} />
      ))}
    </div>
  );
}
export function Result({ result, children }) {
  return result.loading ? (
    <Skeleton />
  ) : result.error ? (
    <Failure {...result} />
  ) : (
    children(result.data)
  );
}
export class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <section className="notice" role="alert">
        <h1>Что-то пошло не так</h1>
        <p>Обновите страницу или вернитесь в каталог.</p>
        <Link to="/" onClick={() => this.setState({ failed: false })}>
          На главную
        </Link>
      </section>
    ) : (
      this.props.children
    );
  }
}
