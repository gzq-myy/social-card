import { CircleAlert, CircleCheck, X } from 'lucide-react'

export interface ToastMessage {
  text: string
  error?: boolean
  action?: { label: string; run: () => void }
}

export function Toast({ message, onClose }: { message: ToastMessage | null; onClose: () => void }) {
  if (!message) return null
  const Icon = message.error ? CircleAlert : CircleCheck
  return <div className={'toast' + (message.error ? ' toast-error' : '')} role={message.error ? 'alert' : 'status'}>
    <Icon size={18} />
    <span>{message.text}</span>
    {message.action && <button className="button toast-action" onClick={message.action.run}>{message.action.label}</button>}
    <button className="button icon-button" onClick={onClose} aria-label="关闭提示"><X size={16} /></button>
  </div>
}
