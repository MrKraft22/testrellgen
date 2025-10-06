import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Wallet as WalletIcon, Plus, Edit2, Trash2, TrendingUp, DollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertWalletSchema, type Wallet, type Partner } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import type { z } from "zod";

interface WalletManagementProps {
  partner: Partner;
}

type WalletFormData = z.infer<typeof insertWalletSchema>;

export default function WalletManagement({ partner }: WalletManagementProps) {
  const { partner: currentPartner } = useAuth();
  const { toast } = useToast();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedWallet, setSelectedWallet] = useState<Wallet | null>(null);

  // Fetch wallets (filtered by partner on frontend since API returns all couple wallets)
  const { data, isLoading } = useQuery<{ wallets: Wallet[] }>({
    queryKey: ["/api/wallets"],
  });

  const allWallets = data?.wallets ?? [];
  
  // Filter wallets for this specific partner
  const wallets = allWallets.filter(w => w.partnerId === partner.id);
  
  // Check if current user owns this partner (can edit wallets)
  const canEdit = currentPartner?.id === partner.id;

  // Create wallet mutation
  const createWalletMutation = useMutation({
    mutationFn: async (data: WalletFormData) => {
      return apiRequest("POST", "/api/wallets", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wallets"] });
      setIsCreateDialogOpen(false);
      toast({
        title: "Кошелёк создан",
        description: "Новый кошелёк успешно добавлен",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Ошибка",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Update wallet mutation
  const updateWalletMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<WalletFormData> }) => {
      return apiRequest("PATCH", `/api/wallets/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wallets"] });
      setIsEditDialogOpen(false);
      setSelectedWallet(null);
      toast({
        title: "Кошелёк обновлён",
        description: "Изменения сохранены",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Ошибка",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Delete wallet mutation
  const deleteWalletMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/wallets/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wallets"] });
      toast({
        title: "Кошелёк удалён",
        description: "Кошелёк успешно удалён",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Ошибка",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Create wallet form
  const createForm = useForm<WalletFormData>({
    resolver: zodResolver(insertWalletSchema),
    defaultValues: {
      name: "",
      type: "card",
      currency: "RUB",
      balance: "0",
    },
  });

  // Edit wallet form
  const editForm = useForm<WalletFormData>({
    resolver: zodResolver(insertWalletSchema),
    defaultValues: {
      name: "",
      type: "card",
      currency: "RUB",
      balance: "0",
    },
  });

  // When edit dialog opens, populate form
  const handleEditClick = (wallet: Wallet) => {
    setSelectedWallet(wallet);
    editForm.reset({
      name: wallet.name,
      type: wallet.type as "card" | "crypto" | "cash",
      currency: wallet.currency as any, // Type will be inferred from schema
      balance: wallet.balance,
    });
    setIsEditDialogOpen(true);
  };

  const onCreateSubmit = (data: WalletFormData) => {
    createWalletMutation.mutate({ ...data, partnerId: partner.id } as any);
  };

  const onEditSubmit = (data: WalletFormData) => {
    if (selectedWallet) {
      updateWalletMutation.mutate({ id: selectedWallet.id, data });
    }
  };

  const handleDelete = (id: number) => {
    if (confirm("Вы уверены, что хотите удалить этот кошелёк?")) {
      deleteWalletMutation.mutate(id);
    }
  };

  // Calculate total capital in USD
  const totalCapitalUsd = wallets.reduce((sum, wallet) => {
    return sum + parseFloat(wallet.balanceUsd || wallet.balance);
  }, 0);

  const getWalletIcon = (type: string) => {
    switch (type) {
      case "crypto":
        return "₿";
      case "cash":
        return "💵";
      default:
        return "💳";
    }
  };

  const getWalletTypeLabel = (type: string) => {
    switch (type) {
      case "crypto":
        return "Крипто кошелёк";
      case "cash":
        return "Наличные";
      default:
        return "Банковская карта";
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-32 bg-gray-200 dark:bg-gray-700 rounded-lg animate-pulse" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 bg-gray-200 dark:bg-gray-700 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Total Capital Card */}
      <Card className="bg-gradient-to-br from-blue-500 to-blue-600 dark:from-blue-700 dark:to-blue-800 text-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white">
            <DollarSign className="w-6 h-6" />
            Общий капитал
          </CardTitle>
          <CardDescription className="text-blue-100">
            Сумма всех ваших кошельков в долларах США
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-4xl font-bold">
            ${totalCapitalUsd.toFixed(2)}
          </div>
          <p className="text-sm text-blue-100 mt-2">
            {wallets.length} {wallets.length === 1 ? "кошелёк" : wallets.length < 5 ? "кошелька" : "кошельков"}
          </p>
        </CardContent>
      </Card>

      {/* Wallet List */}
      <div className="flex items-center justify-between">
        <h3 className="text-2xl font-bold">{canEdit ? "Мои кошельки" : `Кошельки (${partner.name})`}</h3>
        {canEdit && (
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-wallet">
                <Plus className="w-4 h-4 mr-2" />
                Добавить кошелёк
              </Button>
            </DialogTrigger>
          <DialogContent className="max-w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Добавить новый кошелёк</DialogTitle>
              <DialogDescription>
                Добавьте банковскую карту, крипто кошелёк или наличные
              </DialogDescription>
            </DialogHeader>
            <Form {...createForm}>
              <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="space-y-4">
                <FormField
                  control={createForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Название</FormLabel>
                      <FormControl>
                        <Input placeholder="Моя карта Сбербанка" {...field} data-testid="input-wallet-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={createForm.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Тип</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-wallet-type">
                            <SelectValue placeholder="Выберите тип" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="z-[100]">
                          <SelectItem value="card">💳 Банковская карта</SelectItem>
                          <SelectItem value="crypto">₿ Крипто кошелёк</SelectItem>
                          <SelectItem value="cash">💵 Наличные</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={createForm.control}
                  name="currency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Валюта</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-wallet-currency">
                            <SelectValue placeholder="Выберите валюту" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="z-[100]">
                          <SelectItem value="RUB">₽ Рубли (RUB)</SelectItem>
                          <SelectItem value="USD">$ Доллары (USD)</SelectItem>
                          <SelectItem value="IDR">Rp Рупии (IDR)</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={createForm.control}
                  name="balance"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Текущий баланс</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          placeholder="0.00"
                          {...field}
                          data-testid="input-wallet-balance"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <DialogFooter>
                  <Button type="submit" disabled={createWalletMutation.isPending} data-testid="button-submit-wallet">
                    {createWalletMutation.isPending ? "Создание..." : "Создать кошелёк"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
        )}
      </div>

      {wallets.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <WalletIcon className="w-16 h-16 text-gray-400 mb-4" />
            <p className="text-lg font-semibold mb-2">Нет кошельков</p>
            <p className="text-gray-600 mb-4">
              {canEdit ? "Добавьте свой первый кошелёк для отслеживания капитала" : `У ${partner.name} пока нет кошельков`}
            </p>
            {canEdit && (
              <Button onClick={() => setIsCreateDialogOpen(true)} data-testid="button-add-first-wallet">
                <Plus className="w-4 h-4 mr-2" />
                Добавить кошелёк
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {wallets.map((wallet) => (
            <Card key={wallet.id} className="hover:shadow-lg transition-shadow" data-testid={`card-wallet-${wallet.id}`}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <span className="text-2xl">{getWalletIcon(wallet.type)}</span>
                  {wallet.name}
                </CardTitle>
                <CardDescription>{getWalletTypeLabel(wallet.type)}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Баланс</p>
                    <p className="text-2xl font-bold">
                      {wallet.currency === "RUB" ? "₽" : wallet.currency === "IDR" ? "Rp" : "$"} {parseFloat(wallet.balance).toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">В долларах</p>
                    <p className="text-lg font-semibold text-green-600 dark:text-green-400">
                      ${parseFloat(wallet.balanceUsd || wallet.balance).toFixed(2)}
                    </p>
                  </div>
                  {wallet.isActive === false && (
                    <p className="text-sm text-red-500">Неактивен</p>
                  )}
                </div>
              </CardContent>
              {canEdit && (
                <CardFooter className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleEditClick(wallet)}
                    data-testid={`button-edit-wallet-${wallet.id}`}
                  >
                    <Edit2 className="w-4 h-4 mr-1" />
                    Редактировать
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDelete(wallet.id)}
                    disabled={deleteWalletMutation.isPending}
                    data-testid={`button-delete-wallet-${wallet.id}`}
                  >
                    <Trash2 className="w-4 h-4 mr-1" />
                    Удалить
                  </Button>
                </CardFooter>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Редактировать кошелёк</DialogTitle>
            <DialogDescription>
              Обновите информацию о кошельке
            </DialogDescription>
          </DialogHeader>
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
              <FormField
                control={editForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Название</FormLabel>
                    <FormControl>
                      <Input placeholder="Моя карта Сбербанка" {...field} data-testid="input-edit-wallet-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={editForm.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Тип</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-edit-wallet-type">
                          <SelectValue placeholder="Выберите тип" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="z-[100]">
                        <SelectItem value="card">💳 Банковская карта</SelectItem>
                        <SelectItem value="crypto">₿ Крипто кошелёк</SelectItem>
                        <SelectItem value="cash">💵 Наличные</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={editForm.control}
                name="currency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Валюта</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-edit-wallet-currency">
                          <SelectValue placeholder="Выберите валюту" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="z-[100]">
                        <SelectItem value="RUB">₽ Рубли (RUB)</SelectItem>
                        <SelectItem value="USD">$ Доллары (USD)</SelectItem>
                        <SelectItem value="IDR">Rp Рупии (IDR)</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={editForm.control}
                name="balance"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Текущий баланс</FormLabel>
                    <FormControl>
                      <Input
                        type="text"
                        placeholder="0.00"
                        {...field}
                        data-testid="input-edit-wallet-balance"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="submit" disabled={updateWalletMutation.isPending} data-testid="button-update-wallet">
                  {updateWalletMutation.isPending ? "Сохранение..." : "Сохранить изменения"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
