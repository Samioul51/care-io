"use client";

export default function Error({ error, reset }) {
  return (
    <section className="w-full max-w-[1440px] mx-auto min-h-[60vh] flex flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Something went wrong</h1>
      <p className="text-gray-600 max-w-lg">
        We could not load this page right now. Please try again.
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="bg-[#2563eb] text-white font-medium py-2.5 px-6 rounded-full cursor-pointer hover:bg-blue-700 transition-colors"
      >
        Try again
      </button>
    </section>
  );
}
