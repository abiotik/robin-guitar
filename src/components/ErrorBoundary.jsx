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
        <p className="muted">Check your connection and reload Robin Guitar. Your saved progress stays on this device.</p>
        <button className="btn primary" onClick={() => window.location.reload()}>Reload app</button>
      </section>
    );
  }
}
