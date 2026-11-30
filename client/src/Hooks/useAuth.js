import { useContext } from 'react';
import { UserContext } from '../Contexts/contexts';

export const useAuth = () => useContext(UserContext);
