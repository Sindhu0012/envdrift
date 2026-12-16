export default function ErrorBanner({ error, onClose }) {
  if (!error) return null;
  return (
    <div className="error-banner" role="alert">
      <div>
        <strong>{error.message}</strong>
        {error.details?.length > 0 && (
          <ul>
            {error.details.map((detail, index) => (
              <li key={index}>
                <code>{detail.field}</code>: {detail.message}
              </li>
            ))}
          </ul>
        )}
      </div>
      {onClose && (
        <button type="button" className="link-button" onClick={onClose} aria-label="Dismiss error">
          ✕
        </button>
      )}
    </div>
  );
}
