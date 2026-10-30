import { useQuery } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { memberApi } from "../lib/api";
import type { Member } from "../lib/types";
import { useAuth } from "./auth-context";

interface MemberContextValue {
  members: Member[];
  currentMember: Member | null;
  currentMemberId: string | null;
  setCurrentMemberId: (id: string) => void;
  loading: boolean;
  error: Error | null;
  refetch: () => void;
}

const MemberContext = createContext<MemberContextValue | null>(null);
const STORAGE_KEY = "healthtrace_current_member";

export function MemberProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const enabled = user?.role === "USER";
  const query = useQuery({
    queryKey: ["members"],
    queryFn: () => memberApi.list(),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
  const [currentMemberId, setCurrentId] = useState<string | null>(() =>
    localStorage.getItem(STORAGE_KEY),
  );

  const members = useMemo(() => query.data?.items ?? [], [query.data]);

  useEffect(() => {
    if (members.length === 0) {
      if (currentMemberId !== null) setCurrentId(null);
      return;
    }
    if (!currentMemberId || !members.some((member) => member.id === currentMemberId)) {
      const next = members[0].id;
      setCurrentId(next);
      localStorage.setItem(STORAGE_KEY, next);
    }
  }, [members, currentMemberId]);

  const setCurrentMemberId = useCallback((id: string) => {
    setCurrentId(id);
    localStorage.setItem(STORAGE_KEY, id);
  }, []);

  const currentMember =
    members.find((member) => member.id === currentMemberId) ?? null;

  const value = useMemo(
    () => ({
      members,
      currentMember,
      currentMemberId,
      setCurrentMemberId,
      loading: query.isLoading,
      error: query.error,
      refetch: () => {
        void query.refetch();
      },
    }),
    [members, currentMember, currentMemberId, setCurrentMemberId, query],
  );

  return <MemberContext.Provider value={value}>{children}</MemberContext.Provider>;
}

export function useMember(): MemberContextValue {
  const context = useContext(MemberContext);
  if (!context) throw new Error("useMember must be used inside MemberProvider");
  return context;
}
