import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { 
  Loader2, 
  ArrowLeft, 
  Sparkles, 
  Users, 
  CreditCard, 
  Plus, 
  Minus, 
  Pause, 
  Play,
  Eye,
  History
} from "lucide-react";
import { format } from "date-fns";
import { useAdmin } from "@/hooks/useAdmin";

interface User {
  id: string;
  user_id: string;
  email: string;
  name: string;
  mobile_number: string;
  city: string;
  gender: string;
  is_paused: boolean;
  created_at: string;
  credits_available: number;
  total_credits_purchased: number;
}

interface Transaction {
  id: string;
  amount: number;
  transaction_type: string;
  description: string;
  created_at: string;
}

export default function Admin() {
  const navigate = useNavigate();
  const { isAdmin, loading: adminLoading } = useAdmin();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [showProfile, setShowProfile] = useState(false);
  const [showTransactions, setShowTransactions] = useState(false);
  const [showCreditDialog, setShowCreditDialog] = useState(false);
  const [creditAmount, setCreditAmount] = useState("");
  const [creditDescription, setCreditDescription] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (!adminLoading && !isAdmin) {
      toast.error("Access denied");
      navigate("/");
    }
  }, [adminLoading, isAdmin, navigate]);

  useEffect(() => {
    if (isAdmin) {
      fetchUsers();
    }
  }, [isAdmin]);

  const fetchUsers = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();

const { data, error } = await supabase.functions.invoke("admin", {
  body: { action: "get_all_users" },
  headers: {
    Authorization: `Bearer ${session?.access_token}`,
  },
});

      if (error) throw error;
      setUsers(data.users || []);
    } catch (error: any) {
      console.error("Error fetching users:", error);
      toast.error("Failed to load users");
    } finally {
      setLoading(false);
    }
  };

  const fetchTransactions = async (userId: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();

const { data, error } = await supabase.functions.invoke("admin", {
  body: { action: "get_user_transactions", userId },
  headers: {
    Authorization: `Bearer ${session?.access_token}`,
  },
});

      if (error) throw error;
      setTransactions(data.transactions || []);
    } catch (error: any) {
      console.error("Error fetching transactions:", error);
      toast.error("Failed to load transactions");
    }
  };

  const handleViewProfile = (user: User) => {
    setSelectedUser(user);
    setShowProfile(true);
  };

  const handleViewTransactions = async (user: User) => {
    setSelectedUser(user);
    await fetchTransactions(user.user_id);
    setShowTransactions(true);
  };

  const handleOpenCreditDialog = (user: User) => {
    setSelectedUser(user);
    setCreditAmount("");
    setCreditDescription("");
    setShowCreditDialog(true);
  };

  const handleUpdateCredits = async (isAddition: boolean) => {
    if (!selectedUser || !creditAmount) return;

    const amount = parseInt(creditAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }

    setActionLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();

const { data, error } = await supabase.functions.invoke("admin", {
  body: {
    action: "update_credits",
    userId: selectedUser.user_id,
    amount: isAddition ? amount : -amount,
    description: creditDescription,
  },
  headers: {
    Authorization: `Bearer ${session?.access_token}`,
  },
});

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      toast.success(`Credits ${isAddition ? "added" : "removed"} successfully`);
      setShowCreditDialog(false);
      await fetchUsers();
    } catch (error: any) {
      toast.error(error.message || "Failed to update credits");
    } finally {
      setActionLoading(false);
    }
  };

  const handleTogglePause = async (user: User) => {
    setActionLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();

const { data, error } = await supabase.functions.invoke("admin", {
  body: {
    action: "toggle_pause",
    userId: user.user_id,
    paused: !user.is_paused,
  },
  headers: {
    Authorization: `Bearer ${session?.access_token}`,
  },
});

      if (error) throw error;

      toast.success(`User ${user.is_paused ? "unpaused" : "paused"} successfully`);
      await fetchUsers();
    } catch (error: any) {
      toast.error("Failed to toggle user status");
    } finally {
      setActionLoading(false);
    }
  };

  if (adminLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-secondary/30 to-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary/30 to-background">
      {/* Header */}
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-accent" />
            <h1 className="text-2xl font-bold text-foreground">instaresume</h1>
            <Badge variant="secondary" className="ml-2">Admin</Badge>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate("/")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to App
          </Button>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="shadow-elegant border-border/50">
              <CardHeader className="pb-2">
                <CardDescription>Total Users</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
                  <span className="text-3xl font-bold text-foreground">{users.length}</span>
                </div>
              </CardContent>
            </Card>
            <Card className="shadow-elegant border-border/50">
              <CardHeader className="pb-2">
                <CardDescription>Active Users</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <Play className="h-5 w-5 text-green-500" />
                  <span className="text-3xl font-bold text-foreground">
                    {users.filter((u) => !u.is_paused).length}
                  </span>
                </div>
              </CardContent>
            </Card>
            <Card className="shadow-elegant border-border/50">
              <CardHeader className="pb-2">
                <CardDescription>Paused Users</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <Pause className="h-5 w-5 text-red-500" />
                  <span className="text-3xl font-bold text-foreground">
                    {users.filter((u) => u.is_paused).length}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Users Table */}
          <Card className="shadow-elegant border-border/50">
            <CardHeader>
              <CardTitle>All Users</CardTitle>
              <CardDescription>Manage user accounts and credits</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Credits</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Joined</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{user.name || "No name"}</p>
                            <p className="text-sm text-muted-foreground">{user.email}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <CreditCard className="h-4 w-4 text-primary" />
                            <span className="font-semibold">{user.credits_available}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {user.is_paused ? (
                            <Badge variant="destructive">Paused</Badge>
                          ) : (
                            <Badge variant="default" className="bg-green-500">Active</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {format(new Date(user.created_at), "MMM dd, yyyy")}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleViewProfile(user)}
                              title="View Profile"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleViewTransactions(user)}
                              title="View Transactions"
                            >
                              <History className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleOpenCreditDialog(user)}
                              title="Manage Credits"
                            >
                              <CreditCard className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleTogglePause(user)}
                              disabled={actionLoading}
                              title={user.is_paused ? "Unpause User" : "Pause User"}
                            >
                              {user.is_paused ? (
                                <Play className="h-4 w-4 text-green-500" />
                              ) : (
                                <Pause className="h-4 w-4 text-red-500" />
                              )}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Profile Dialog */}
      <Dialog open={showProfile} onOpenChange={setShowProfile}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>User Profile</DialogTitle>
            <DialogDescription>View user details</DialogDescription>
          </DialogHeader>
          {selectedUser && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Name</Label>
                  <p className="font-medium">{selectedUser.name || "Not set"}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Email</Label>
                  <p className="font-medium">{selectedUser.email}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Mobile</Label>
                  <p className="font-medium">{selectedUser.mobile_number || "Not set"}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">City</Label>
                  <p className="font-medium">{selectedUser.city || "Not set"}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Gender</Label>
                  <p className="font-medium">{selectedUser.gender || "Not set"}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Status</Label>
                  <p className="font-medium">
                    {selectedUser.is_paused ? (
                      <Badge variant="destructive">Paused</Badge>
                    ) : (
                      <Badge variant="default" className="bg-green-500">Active</Badge>
                    )}
                  </p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Credits Available</Label>
                  <p className="font-medium">{selectedUser.credits_available}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Total Purchased</Label>
                  <p className="font-medium">{selectedUser.total_credits_purchased}</p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Transactions Dialog */}
      <Dialog open={showTransactions} onOpenChange={setShowTransactions}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Transaction History</DialogTitle>
            <DialogDescription>
              {selectedUser?.email}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {transactions.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No transactions yet</p>
            ) : (
              transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between p-3 border border-border/50 rounded-lg"
                >
                  <div>
                    <p className="font-medium">
                      {tx.transaction_type.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
                    </p>
                    {tx.description && (
                      <p className="text-sm text-muted-foreground">{tx.description}</p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(tx.created_at), "MMM dd, yyyy 'at' h:mm a")}
                    </p>
                  </div>
                  <span className={`font-bold ${tx.amount > 0 ? "text-green-500" : "text-red-500"}`}>
                    {tx.amount > 0 ? "+" : ""}{tx.amount}
                  </span>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Credit Management Dialog */}
      <Dialog open={showCreditDialog} onOpenChange={setShowCreditDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manage Credits</DialogTitle>
            <DialogDescription>
              {selectedUser?.email} - Current: {selectedUser?.credits_available} credits
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="amount">Amount</Label>
              <Input
                id="amount"
                type="number"
                min="1"
                placeholder="Enter credit amount"
                value={creditAmount}
                onChange={(e) => setCreditAmount(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="description">Description (optional)</Label>
              <Input
                id="description"
                placeholder="Reason for adjustment"
                value={creditDescription}
                onChange={(e) => setCreditDescription(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => handleUpdateCredits(false)}
              disabled={actionLoading || !creditAmount}
              className="gap-2"
            >
              {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Minus className="h-4 w-4" />}
              Remove Credits
            </Button>
            <Button
              onClick={() => handleUpdateCredits(true)}
              disabled={actionLoading || !creditAmount}
              className="gap-2"
            >
              {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add Credits
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
