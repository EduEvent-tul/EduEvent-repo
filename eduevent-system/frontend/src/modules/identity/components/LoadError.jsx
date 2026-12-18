import { getErrorMessage } from '../utils';
import Alert from './Alert';

export default function LoadError({ error, onRetry }) {
  return (
    <div className="idn-stack">
      <Alert kind="error">{getErrorMessage(error)}</Alert>
      {onRetry && (
        <div>
          <button type="button" className="idn-btn" onClick={onRetry}>
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
