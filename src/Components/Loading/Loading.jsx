const Loading = ({ label = "Loading your Care.IO information" }) => (
    <div className="care-container flex min-h-48 items-center justify-center py-12" role="status" aria-live="polite">
        <span className="loading loading-spinner loading-md text-blue-600" aria-hidden="true"></span>
        <span className="sr-only">{label}</span>
    </div>
);

export default Loading;
