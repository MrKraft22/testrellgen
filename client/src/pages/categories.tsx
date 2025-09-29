import { useAuth } from "@/hooks/useAuth";
import CategoryManagement from "@/components/category-management";

export default function CategoriesPage() {
  const { user, partner } = useAuth();

  if (!user || !partner) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-4">
            Авторизация требуется
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            Для управления категориями необходимо войти в систему и создать профиль партнера.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <CategoryManagement partnerId={partner.id} />
      </div>
    </div>
  );
}