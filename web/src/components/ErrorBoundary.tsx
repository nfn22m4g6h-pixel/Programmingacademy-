import { Component, type ReactNode } from "react";

interface Props { children: ReactNode; resetKey: string; title: string; text: string; reload: string; home: string }
interface State { error: Error | null }

/** Shows a recovery screen instead of a blank page when a page crashes; resets on navigation. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error): State { return { error }; }
  componentDidCatch(error: Error) { console.error("Page error:", error); }
  componentDidUpdate(prev: Props) { if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null }); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="text-5xl">⚠️</div>
        <h1 className="mt-4 text-2xl font-bold">{this.props.title}</h1>
        <p className="mt-2 muted">{this.props.text}</p>
        <div className="mt-6 flex justify-center gap-2">
          <button className="btn-primary" onClick={() => location.reload()}>{this.props.reload}</button>
          <a className="btn-outline" href="/">{this.props.home}</a>
        </div>
      </div>
    );
  }
}
