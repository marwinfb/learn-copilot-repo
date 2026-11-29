import { Component } from 'react'

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidUpdate(prevProps) {
    // Reset when the component path changes
    if (prevProps.componentPath !== this.props.componentPath) {
      this.setState({ hasError: false, error: null })
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center h-64 text-center p-8">
          <div className="text-5xl mb-4">⚠️</div>
          <h3 className="text-base font-semibold text-gray-900 mb-2">Component failed to render</h3>
          <p className="text-sm text-gray-500 font-mono bg-gray-100 px-3 py-2 rounded max-w-lg break-all">
            {this.state.error?.message || 'Unknown error'}
          </p>
        </div>
      )
    }
    return this.props.children
  }
}
