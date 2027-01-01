import React from "react";
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || "An unexpected error occurred." };
  }
  componentDidCatch(error) {
    console.error("SMIT Edu boundary caught:", error);
  }
  render() {
    if (this.state.hasError) {
      return <div className="min-h-screen flex items-center justify-center bg-[#FFFFFF] p-6">
          <div className="max-w-md w-full bg-white border border-[#DCE7F7] rounded-2xl p-6 text-center shadow-xs">
            <h1 className="font-display text-lg font-bold text-[#0F274A]">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#476285]">{this.state.message}</p>
            <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
      >
              Reload SMIT Edu
            </button>
          </div>
        </div>;
    }
    return this.props.children;
  }
}
export {
  ErrorBoundary
};
