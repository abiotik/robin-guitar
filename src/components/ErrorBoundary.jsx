import React from 'react';

// Keeps one broken page from blanking the whole app. Shows what happened and
// offers a way out; the rest of the app (navigation, timer) keeps working.
export default class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('Page error', error, info?.componentStack); }
  componentDidUpdate(prev) { if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null }); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section className="card" role="alert">
        <h1>This page could not open</h1>
        <p className="muted">Something in the saved data for this page is not as expected. Your other progress is safe.</p>
        <p className="muted small-text">Error: {String(this.state.error?.message || this.state.error)}</p>
        <div className="row">
          <button className="btn primary" onClick={() => this.setState({ error: null })}>Try again</button>
          {this.props.onReset && <button className="btn" onClick={() => { this.props.onReset(); this.setState({ error: null }); }}>{this.props.resetLabel || 'Clear this page’s saved state'}</button>}
        </div>
      </section>
    );
  }
}
