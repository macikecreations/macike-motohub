import { MotohubWeb } from '@/components/MotohubWeb'

/** Django admin (superuser only). */
export default function AdminTab() {
  return <MotohubWeb path="/admin/" />
}
