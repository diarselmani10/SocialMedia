import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import Modal from "../components/Modal";
import Composer from "../components/Composer";

const ComposerContext = createContext<() => void>(() => {});

/** Opens the "New post" dialog from anywhere (sidebar button, mobile compose button). */
// eslint-disable-next-line react-refresh/only-export-components
export const useOpenComposer = () => useContext(ComposerContext);

export function ComposerProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <ComposerContext.Provider value={() => setOpen(true)}>
      {children}
      <Modal open={open} onClose={close} title="New post">
        <div className="p-4">
          <Composer autoFocus onPosted={close} />
        </div>
      </Modal>
    </ComposerContext.Provider>
  );
}
