import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { User } from "@shared/models/auth";
import type { HostProfile, StudentProfile } from "@shared/schema";

interface UserProfile {
  user: User;
  hostProfile: HostProfile | null;
  studentProfile: StudentProfile | null;
}

async function fetchUser(): Promise<UserProfile | null> {
  const response = await fetch("/api/auth/user", {
    credentials: "include",
  });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`${response.status}: ${response.statusText}`);
  }

  const user = await response.json();
  
  // Fetch profiles in parallel
  const [hostRes, studentRes] = await Promise.all([
    fetch("/api/host/profile", { credentials: "include" }),
    fetch("/api/student/profile", { credentials: "include" }),
  ]);

  const hostProfile = hostRes.ok ? await hostRes.json() : null;
  const studentProfile = studentRes.ok ? await studentRes.json() : null;

  return { user, hostProfile, studentProfile };
}

async function logout(): Promise<void> {
  await fetch("/api/logout", { method: "POST", credentials: "include" });
  window.location.href = "/";
}

export type UserRole = "host" | "student" | "none";

export function useAuth() {
  const queryClient = useQueryClient();
  const { data, isLoading, isFetching } = useQuery<UserProfile | null>({
    queryKey: ["/api/auth/user"],
    queryFn: fetchUser,
    retry: false,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.setQueryData(["/api/auth/user"], null);
    },
  });

  const user = data?.user || null;
  const hostProfile = data?.hostProfile || null;
  const studentProfile = data?.studentProfile || null;
  const isAuthenticated = !!user;

  // Determine primary role
  const getRole = (): UserRole => {
    if (!isAuthenticated) return "none";
    if (hostProfile) return "host";
    if (studentProfile) return "student";
    return "none";
  };

  // Get role-based redirect path
  const getRoleBasedRedirect = (): string => {
    if (!isAuthenticated) return "/auth";
    const role = getRole();
    if (role === "host") return "/host";
    if (role === "student") return "/student";
    return "/onboarding";
  };

  // Check if user needs onboarding
  const needsOnboarding = (): boolean => {
    return isAuthenticated && !hostProfile && !studentProfile;
  };

  return {
    user,
    hostProfile,
    studentProfile,
    isLoading: isLoading || isFetching,
    isAuthenticated,
    role: getRole(),
    getRoleBasedRedirect,
    needsOnboarding,
    logout: logoutMutation.mutate,
    isLoggingOut: logoutMutation.isPending,
    refetch: () => queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] }),
  };
}
