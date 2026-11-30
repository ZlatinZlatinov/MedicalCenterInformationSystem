import { useContext } from 'react';
import { ToastContext } from '../Contexts/contexts';

export const useToast = () => useContext(ToastContext);
