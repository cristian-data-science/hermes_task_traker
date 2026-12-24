import { Component, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";

/**
 * Contiene la caída de UNA vista: el resto de la app sigue en pie. Se reinicia
 * al cambiar `resetKey` (otra vista).
 */
export class ErrorBoundary extends Component<
  { children: ReactNode; resetKey: string },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    if (import.meta.env.DEV) console.error("[vista]", error);
  }

  componentDidUpdate(prev: { resetKey: string }) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="mx-auto mt-16 max-w-sm text-center">
        <TriangleAlert className="mx-auto mb-3 h-8 w-8 text-danger" />
        <p className="font-semibold text-ink">Esta vista no se pudo mostrar</p>
        <p className="mt-1 text-sm text-mute">
          Tus datos están a salvo. Recarga la página para volver a intentarlo.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="btn-primary mt-4"
        >
          Recargar
        </button>
      </div>
    );
  }
}
