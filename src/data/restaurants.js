export const locationOptions = [
  {
    id: "downtown",
    label: "Downtown, Toronto",
    detail: "Queen St W and Spadina Ave",
  },
  {
    id: "midtown",
    label: "Midtown, Toronto",
    detail: "Yonge St and Eglinton Ave",
  },
  {
    id: "harbourfront",
    label: "Harbourfront, Toronto",
    detail: "Queens Quay W and York St",
  },
];

export const quickFilters = [
  "Fast delivery",
  "Healthy",
  "Pizza",
  "Korean",
  "Under $20",
  "New on Foodundo",
];

export const discoveryItems = [
  {
    id: "healthy",
    label: "Healthy",
    icon: "H",
    image:
      "https://unsplash.com/photos/IPf_DhLRN4c/download?force=true&w=900",
  },
  {
    id: "pizza",
    label: "Pizza",
    icon: "P",
    image:
      "https://unsplash.com/photos/MQUqbmszGGM/download?force=true&w=900",
  },
  {
    id: "korean",
    label: "Korean",
    icon: "K",
    image:
      "https://unsplash.com/photos/c6J2thg8k04/download?force=true&w=900",
  },
  {
    id: "drinks",
    label: "Drinks",
    icon: "D",
    image:
      "https://images.pexels.com/photos/2103949/pexels-photo-2103949.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    id: "comfort",
    label: "Comfort",
    icon: "C",
    image:
      "https://images.pexels.com/photos/70497/pexels-photo-70497.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    id: "dessert",
    label: "Desserts",
    icon: "S",
    image:
      "https://images.pexels.com/photos/291528/pexels-photo-291528.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
];

export const restaurants = [
  {
    id: "green-bowl",
    name: "Green Bowl Kitchen",
    category: "Healthy",
    eta: "18-24 min",
    rating: 4.8,
    fee: 2.99,
    offer: "UPTO 40% OFF",
    priceRange: "Under $20",
    tags: ["Fast delivery", "Healthy", "Under $20", "New on Foodundo"],
    image:
      "https://unsplash.com/photos/IPf_DhLRN4c/download?force=true&w=1200",
    description: "Fresh bowls, protein plates, and cold-pressed juices.",
    menu: [
      {
        id: "gb-1",
        name: "Salmon Power Bowl",
        price: 15.5,
        badge: "Recommended",
        type: "Non-Veg",
        image:
          "https://unsplash.com/photos/IPf_DhLRN4c/download?force=true&w=700",
        description: "Roasted salmon, avocado, quinoa, cucumber, and lemon tahini.",
      },
      {
        id: "gb-2",
        name: "Harvest Chicken Bowl",
        price: 13.25,
        badge: "Bestseller",
        type: "Non-Veg",
        image:
          "https://images.pexels.com/photos/1640774/pexels-photo-1640774.jpeg?auto=compress&cs=tinysrgb&w=700",
        description: "Herb chicken, sweet potato, kale, brown rice, and chimichurri.",
      },
      {
        id: "gb-3",
        name: "Citrus Glow Juice",
        price: 5.5,
        badge: "Fresh",
        type: "Veg",
        image:
          "https://images.pexels.com/photos/2103949/pexels-photo-2103949.jpeg?auto=compress&cs=tinysrgb&w=700",
        description: "Orange, carrot, ginger, and pineapple with a bright citrus finish.",
      },
    ],
  },
  {
    id: "fire-crust",
    name: "Fire Crust Pizza",
    category: "Pizza",
    eta: "20-30 min",
    rating: 4.7,
    fee: 3.49,
    offer: "FREE DELIVERY",
    priceRange: "Under $20",
    tags: ["Pizza", "Fast delivery", "Under $20"],
    image:
      "https://unsplash.com/photos/MQUqbmszGGM/download?force=true&w=1200",
    description: "Stone-baked pizza, garlic sides, and all the late-night comfort.",
    menu: [
      {
        id: "fc-1",
        name: "Truffle Mushroom Pizza",
        price: 18.75,
        badge: "Chef's pick",
        type: "Veg",
        image:
          "https://unsplash.com/photos/MQUqbmszGGM/download?force=true&w=700",
        description: "Wild mushrooms, mozzarella, truffle cream, and arugula.",
      },
      {
        id: "fc-2",
        name: "Hot Honey Pepperoni",
        price: 17.25,
        badge: "Bestseller",
        type: "Non-Veg",
        image:
          "https://unsplash.com/photos/r7UpxsYNr0I/download?force=true&w=700",
        description: "Pepperoni, basil, mozzarella, and a hot honey drizzle.",
      },
      {
        id: "fc-3",
        name: "Burrata Garlic Knots",
        price: 8.95,
        badge: "Side favorite",
        type: "Veg",
        image:
          "https://unsplash.com/photos/yl33be56sbg/download?force=true&w=700",
        description: "Soft knots, roasted garlic butter, and whipped burrata.",
      },
    ],
  },
  {
    id: "seoul-stop",
    name: "Seoul Stop",
    category: "Korean",
    eta: "16-22 min",
    rating: 4.9,
    fee: 1.99,
    offer: "ITEMS AT $12",
    priceRange: "Under $20",
    tags: ["Korean", "Fast delivery", "Under $20", "New on Foodundo"],
    image:
      "https://unsplash.com/photos/c6J2thg8k04/download?force=true&w=1200",
    description: "Bold rice bowls, crispy bites, and Seoul-style comfort food.",
    menu: [
      {
        id: "ss-1",
        name: "Spicy Bulgogi Rice Box",
        price: 14.95,
        badge: "Recommended",
        type: "Non-Veg",
        image:
          "https://images.pexels.com/photos/723198/pexels-photo-723198.jpeg?auto=compress&cs=tinysrgb&w=700",
        description: "Marinated beef, kimchi slaw, sesame rice, and pickled radish.",
      },
      {
        id: "ss-2",
        name: "Korean Fried Chicken Bites",
        price: 11.5,
        badge: "Bestseller",
        type: "Non-Veg",
        image:
          "https://unsplash.com/photos/c6J2thg8k04/download?force=true&w=700",
        description: "Crispy chicken, gochujang glaze, scallions, and sesame.",
      },
      {
        id: "ss-3",
        name: "Yuzu Matcha Cooler",
        price: 6.25,
        badge: "Fresh",
        type: "Veg",
        image:
          "https://images.pexels.com/photos/5946972/pexels-photo-5946972.jpeg?auto=compress&cs=tinysrgb&w=700",
        description: "Sparkling yuzu, mint, and chilled ceremonial matcha.",
      },
    ],
  },
];

export const orderStages = [
  "Order placed",
  "Kitchen confirmed",
  "Courier assigned",
  "On the way",
  "Delivered",
];
