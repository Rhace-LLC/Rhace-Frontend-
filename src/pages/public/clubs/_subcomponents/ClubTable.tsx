import { ChevronDown } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import UniversalLoader from '@/components/user/ui/LogoLoader';
import { clubService } from '@/services/club.service';

import { formatPrice } from '@/utils/money';
interface Category {
  name: string;
  category: string;
}

interface CategoryFilterProps {
  categories: Category[];
  activeCategory: string;
  onCategoryChange: (category: string) => void;
}

const CategoryFilter = ({ categories, activeCategory, onCategoryChange }: CategoryFilterProps) => {
  return (
    <div className="flex mb-4 flex-wrap">
      {categories.map((category) => (
        <button
          key={category.name}
          onClick={() => onCategoryChange(category.category)}
          className={`px-4 py-2 rounded-full min-w-max text-sm cursor-pointer ${
            activeCategory === category.category
              ? 'bg-res-brand text-white'
              : 'bg-transparent text-gray-700'
          }`}
        >
          {category.name}
        </button>
      ))}
    </div>
  );
};

interface TableItem {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  _id?: any;
  name?: string;
  category?: string;
  price?: number;
  [key: string]: unknown;
}

interface MenuItemCardProps {
  type?: string;
  name?: string;
  price?: number;
}

const MenuItemCard = ({ type, name, price }: MenuItemCardProps) => {
  return (
    <div className="bg-res-card p-3 rounded-res-sm shadow-res-low w-full flex flex-col justify-between hover:shadow-res-medium">
      <div>
        <p className="font-semibold uppercase text-xs text-gray-500 mb-2">{type}</p>
        <h3 className="font-bold text-gray-800 text-sm">{name}</h3>
      </div>
      <p className="font-semibold text-gray-900 mt-4">{formatPrice(price || 0)}</p>
    </div>
  );
};

export default function ClubTable({ id }: { id?: string }) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [itemsToShow, setItemsToShow] = useState(3);
  const [isLoading, setIsLoading] = useState(true);
  const [tables, setTables] = useState<TableItem[]>([]);
  const LOAD_MORE_STEP = 3;

  const fetchMenus = async () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = (await clubService.getTables(id as string)) as any;
      setTables(data?.tables || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMenus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categories: Category[] = [
    {
      name: 'All',
      category: 'All',
    },
    {
      name: 'Regular',
      category: 'Regular',
    },
    {
      name: 'VIP',
      category: 'VIP',
    },
    {
      name: 'VVIP',
      category: 'VVIP',
    },
    {
      name: 'Lounge',
      category: 'Lounge',
    },
  ];
  const filteredItems =
    activeCategory === 'All' ? tables : tables?.filter((item) => item.category === activeCategory);

  const displayedItems = filteredItems?.slice(0, itemsToShow);

  const hasMore = (filteredItems ? filteredItems.length : 0) > itemsToShow;

  const handleShowMore = () => {
    setItemsToShow((prev) =>
      Math.min(prev + LOAD_MORE_STEP, filteredItems ? filteredItems.length : 0)
    );
  };

  const handleCategoryChange = (category: string) => {
    setActiveCategory(category);
    setItemsToShow(3);
  };

  if (isLoading) return <UniversalLoader />;

  return (
    <div className="">
      <div className="w-full">
        <CategoryFilter
          categories={categories}
          activeCategory={activeCategory}
          onCategoryChange={handleCategoryChange}
        />
      </div>
      <>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 mt-4">
          {displayedItems && displayedItems.length > 0 ? (
            displayedItems?.map((item) => (
              <MenuItemCard
                key={item._id}
                type={item.category}
                name={item.name}
                price={item.price}
              />
            ))
          ) : (
            <div className="text-xs text-gray-500">Sorry, no available Menu for this Category</div>
          )}
        </div>

        {hasMore && (
          <div className="mt-8">
            <button
              onClick={handleShowMore}
              className="text-res-brand hover:underline text-sm cursor-pointer flex items-center gap-2"
            >
              Show more <ChevronDown className="h-4 w-4" />
            </button>
          </div>
        )}
      </>
      {/* )} */}
    </div>
  );
}
