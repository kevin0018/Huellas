import { Navigate, Outlet } from 'react-router-dom';
import { Capability, hasCapability } from '../../modules/auth/domain/User';
import { useSessionUser } from '../../features/auth/useSessionUser';

export default function CapabilityRoute({ capability }: { capability: Capability }) {
  const user = useSessionUser();
  return hasCapability(user, capability) ? <Outlet /> : <Navigate to="/user-profile" replace />;
}
