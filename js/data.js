window.STORE_DATA = {
  brand: {
    name: "Shri Hari Sweets",
    tagline: "Rich. Rooted. Reimagined.",
    since: 1999,
    phone: "+91 94427 86250",
    whatsapp: "919442786250",
    locations: ["Keeranatham, Coimbatore", "Village Nagar Branch"],
    hours: "Daily, 8:00 AM – 9:30 PM",
    logo: "assets/images/logo.png"
  },
  freeDeliveryThresholdInr: 499,
  deliveryFeeInr: 49,
  usps: [
    { icon: "leaf", text: "100% Pure A2 Cow Ghee & Groundnut Oil" },
    { icon: "spark", text: "Handcrafted Fresh Daily Since 1999" },
    { icon: "truck", text: "Free Delivery Above ₹499 Across India" },
    { icon: "shield", text: "Lab-Tested Ingredients • Zero Preservatives" }
  ],
  categories: [
    { id: "99-store", name: "₹99 Store", is99: true, badge: "Value", image: "assets/images/mysore-pak.jpg" },
    { id: "newly-launched", name: "Newly Launched", is99: false, badge: "New", image: "assets/images/kaju-dryfruit-rolls.jpg" },
    { id: "sweets", name: "Sweets", is99: false, badge: "", image: "assets/images/mysore-pak.jpg" },
    { id: "savouries", name: "Savouries", is99: false, badge: "", image: "assets/images/butter-murukku.jpg" },
    { id: "artisanal-sweets", name: "Artisanal Sweets", is99: false, badge: "Craft", image: "assets/images/rose-gulkand-barfi.jpg" },
    { id: "gifting", name: "Gifting", is99: false, badge: "Festive", image: "assets/images/gifting-banner.jpg" }
  ],
  products: [
    {
      id: "kaju-dryfruit-rolls",
      name: "Kaju Dry Fruit Rolls",
      category: "sweets",
      section: ["bestsellers", "masterpieces", "newly-launched"],
      badge: "Best Seller",
      ribbonType: "ghee",
      ribbonText: "100% Pure Cashew",
      rating: 4.94,
      reviews: 312,
      shelfLife: "15 Days",
      description: "Melt-in-mouth silver-vark cashew rolls stuffed with roasted pistachios, almonds, and Kashmir saffron.",
      ingredients: "Whole Goa Cashews, Pistachios, Almonds, Cane Sugar, Pure Saffron, Edible Silver Leaf",
      image: "assets/images/kaju-dryfruit-rolls.jpg",
      variants: [
        { label: "250 G", price: 340 },
        { label: "500 G", price: 660 },
        { label: "1 KG", price: 1280 }
      ]
    },
    {
      id: "ghee-mysore-pak",
      name: "Pure Ghee Mysore Pak",
      category: "sweets",
      section: ["bestsellers", "masterpieces"],
      badge: "Signature",
      ribbonType: "ghee",
      ribbonText: "A2 Desi Ghee",
      rating: 4.96,
      reviews: 428,
      shelfLife: "12 Days",
      description: "Our 1999 heritage recipe—silky, porous golden Mysore Pak slow-roasted in pure A2 cow ghee.",
      ingredients: "Roasted Bengal Gram Flour, A2 Cow Ghee, Cane Sugar, Green Cardamom",
      image: "assets/images/mysore-pak.jpg",
      variants: [
        { label: "250 G", price: 240 },
        { label: "500 G", price: 470 },
        { label: "1 KG", price: 920 }
      ]
    },
    {
      id: "kaju-katli",
      name: "Silver-Vark Kaju Katli",
      category: "sweets",
      section: ["bestsellers"],
      badge: "Best Seller",
      ribbonType: "ghee",
      ribbonText: "100% Pure Cashew",
      rating: 4.91,
      reviews: 274,
      shelfLife: "18 Days",
      description: "Thin diamond-cut cashew fudge made from stone-ground W180 cashews and rose-petal essence.",
      ingredients: "W180 Cashews, Cane Sugar, Rose Water, Edible Silver Vark",
      image: "assets/images/kaju-katli.jpg",
      variants: [
        { label: "250 G", price: 320 },
        { label: "500 G", price: 620 },
        { label: "1 KG", price: 1200 }
      ]
    },
    {
      id: "moti-laddu",
      name: "Motichoor Pure Ghee Laddu",
      category: "sweets",
      section: ["bestsellers"],
      badge: "Festive",
      ribbonType: "ghee",
      ribbonText: "100% Pure Ghee",
      rating: 4.88,
      reviews: 196,
      shelfLife: "7 Days",
      description: "Fine golden boondi pearls simmered in saffron-cardamom syrup and studded with roasted melon seeds.",
      ingredients: "Gram Flour, Pure Cow Ghee, Sugar, Melon Seeds, Saffron, Cardamom",
      image: "assets/images/moti-laddu.jpg",
      variants: [
        { label: "250 G", price: 210 },
        { label: "500 G", price: 410 },
        { label: "1 KG", price: 800 }
      ]
    },
    {
      id: "rose-gulkand-barfi",
      name: "Rose Gulkand Pistachio Barfi",
      category: "artisanal-sweets",
      section: ["bestsellers", "masterpieces", "newly-launched"],
      badge: "New",
      ribbonType: "ghee",
      ribbonText: "Artisanal Craft",
      rating: 4.92,
      reviews: 118,
      shelfLife: "10 Days",
      description: "Slow-reduced milk khoya layered with sun-cooked Damask rose gulkand and crunchy green pistachios.",
      ingredients: "Fresh Milk Khoya, Damask Rose Gulkand, Pistachios, Pure Ghee, Cane Sugar",
      image: "assets/images/rose-gulkand-barfi.jpg",
      variants: [
        { label: "150 G", price: 260 },
        { label: "300 G", price: 500 },
        { label: "500 G", price: 820 }
      ]
    },
    {
      id: "badam-halwa",
      name: "Saffron Badam Halwa",
      category: "artisanal-sweets",
      section: ["bestsellers", "newly-launched"],
      badge: "New",
      ribbonType: "ghee",
      ribbonText: "A2 Desi Ghee",
      rating: 4.90,
      reviews: 143,
      shelfLife: "10 Days",
      description: "Blanched Californian almonds ground coarse and slow-cooked with A2 cow ghee and Pampore saffron.",
      ingredients: "Blanched Almonds, A2 Cow Ghee, Cane Sugar, Pampore Saffron, Nutmeg",
      image: "assets/images/badam-halwa.jpg",
      variants: [
        { label: "200 G", price: 290 },
        { label: "400 G", price: 560 }
      ]
    },
    {
      id: "mini-mysore-bite",
      name: "Mini Ghee Mysore Pak Pack",
      category: "sweets",
      section: ["99-store"],
      badge: "₹99 Pick",
      ribbonType: "ghee",
      ribbonText: "100% Pure Ghee",
      rating: 4.86,
      reviews: 164,
      shelfLife: "12 Days",
      description: "Convenient snack-sized pack of our soft pure ghee Mysore Pak—perfect for everyday cravings.",
      ingredients: "Bengal Gram Flour, Pure Cow Ghee, Cane Sugar, Cardamom",
      image: "assets/images/mysore-pak.jpg",
      variants: [
        { label: "120 G", price: 99 },
        { label: "250 G", price: 195 }
      ]
    },
    {
      id: "butter-murukku",
      name: "Crispy Butter Murukku",
      category: "savouries",
      section: ["savouries", "bestsellers", "99-store"],
      badge: "Best Seller",
      ribbonType: "oil",
      ribbonText: "Cold-Pressed Groundnut Oil",
      rating: 4.89,
      reviews: 251,
      shelfLife: "25 Days",
      description: "Light, airy spirals of rice and urad flour churned with white butter and fried fresh in groundnut oil.",
      ingredients: "Raw Rice Flour, Roasted Urad Dal Flour, White Butter, Cumin, Cold-Pressed Groundnut Oil, Salt",
      image: "assets/images/butter-murukku.jpg",
      variants: [
        { label: "150 G", price: 95 },
        { label: "250 G", price: 145 },
        { label: "500 G", price: 280 }
      ]
    },
    {
      id: "kaara-boondi",
      name: "Madras Spicy Kaara Boondi",
      category: "savouries",
      section: ["savouries", "99-store"],
      badge: "Crispy",
      ribbonType: "oil",
      ribbonText: "Pure Groundnut Oil",
      rating: 4.84,
      reviews: 138,
      shelfLife: "25 Days",
      description: "Crunchy gram-flour pearls tossed with roasted peanuts, crushed garlic, curry leaves, and Guntur chilli.",
      ingredients: "Bengal Gram Flour, Peanuts, Curry Leaves, Garlic, Guntur Chilli, Groundnut Oil, Salt",
      image: "assets/images/kaara-boondi.jpg",
      variants: [
        { label: "150 G", price: 89 },
        { label: "250 G", price: 135 },
        { label: "500 G", price: 260 }
      ]
    },
    {
      id: "thattai-nippat",
      name: "Roasted Garlic Thattai",
      category: "savouries",
      section: ["savouries", "99-store"],
      badge: "Daily Fresh",
      ribbonType: "oil",
      ribbonText: "Pure Groundnut Oil",
      rating: 4.87,
      reviews: 121,
      shelfLife: "20 Days",
      description: "Hand-pressed crisp South Indian rice crackers dotted with chana dal, sesame, and roasted garlic.",
      ingredients: "Rice Flour, Chana Dal, White Sesame, Curry Leaves, Roasted Garlic, Groundnut Oil, Salt",
      image: "assets/images/thattai-nippat.jpg",
      variants: [
        { label: "150 G", price: 99 },
        { label: "300 G", price: 185 }
      ]
    },
    {
      id: "kaju-mixture",
      name: "Royal Cashew & Curry Leaf Mixture",
      category: "savouries",
      section: ["savouries", "bestsellers"],
      badge: "Popular",
      ribbonType: "oil",
      ribbonText: "Pure Groundnut Oil",
      rating: 4.93,
      reviews: 204,
      shelfLife: "25 Days",
      description: "Fine ompodi sev blended with ghee-roasted whole cashews, aval flakes, and crisp curry leaves.",
      ingredients: "Gram Flour Sev, Whole Cashews, Beaten Rice, Peanuts, Curry Leaves, Groundnut Oil, Spices",
      image: "assets/images/kaju-mixture.jpg",
      variants: [
        { label: "200 G", price: 180 },
        { label: "400 G", price: 345 }
      ]
    },
    {
      id: "royal-festive-hamper",
      name: "Royal Maroon Festive Assortment Box",
      category: "gifting",
      section: ["gifting", "newly-launched"],
      badge: "Festive Box",
      ribbonType: "ghee",
      ribbonText: "Luxury Packaging",
      rating: 4.97,
      reviews: 94,
      shelfLife: "14 Days",
      description: "Gold-foiled festive box featuring Kaju Katli, Dry Fruit Rolls, Rose Barfi, and Mysore Pak.",
      ingredients: "Assorted Cashew, Almond, Milk Khoya & Pure A2 Cow Ghee Mithai",
      image: "assets/images/gifting-banner.jpg",
      variants: [
        { label: "500 G Box", price: 750 },
        { label: "1 KG Box", price: 1450 }
      ]
    },
    {
      id: "heritage-celebration-box",
      name: "Heritage Ghee Mithai & Dry Fruit Hamper",
      category: "gifting",
      section: ["gifting"],
      badge: "Gifting",
      ribbonType: "ghee",
      ribbonText: "Custom Sleeve Included",
      rating: 4.95,
      reviews: 76,
      shelfLife: "14 Days",
      description: "Curated celebration hamper pairing pure ghee sweets with roasted cashew mixture and a custom greeting card.",
      ingredients: "Pure Ghee Mysore Pak, Kaju Rolls, Badam Halwa & Royal Cashew Mixture",
      image: "assets/images/story-sweets.jpg",
      variants: [
        { label: "750 G Box", price: 1050 },
        { label: "1.5 KG Box", price: 1990 }
      ]
    }
  ],
  reels: [
    {
      id: "reel-mysore-pak",
      tag: "Kitchen Craft",
      caption: "Watch our morning A2 ghee Mysore Pak pour",
      image: "assets/images/mysore-pak.jpg",
      productId: "ghee-mysore-pak"
    },
    {
      id: "reel-kaju-rolls",
      tag: "Festival Spl",
      caption: "Rolling silver-vark Kaju Dry Fruit Rolls by hand",
      image: "assets/images/kaju-dryfruit-rolls.jpg",
      productId: "kaju-dryfruit-rolls"
    },
    {
      id: "reel-butter-murukku",
      tag: "4 PM Crunch",
      caption: "Golden Butter Murukku fresh out of groundnut oil",
      image: "assets/images/butter-murukku.jpg",
      productId: "butter-murukku"
    },
    {
      id: "reel-rose-barfi",
      tag: "Artisanal",
      caption: "Damask rose gulkand layered with roasted pistachios",
      image: "assets/images/rose-gulkand-barfi.jpg",
      productId: "rose-gulkand-barfi"
    },
    {
      id: "reel-gifting",
      tag: "Weddings & Events",
      caption: "Inside our custom gold-foiled celebration hampers",
      image: "assets/images/gifting-banner.jpg",
      productId: "royal-festive-hamper"
    }
  ],
  testimonials: [
    {
      text: "Ordered 80 wedding return boxes from Keeranatham—every Mysore Pak and Kaju Roll tasted freshly made that morning. Our guests couldn't stop asking where they came from.",
      stars: 5,
      author: "Ananya Krishnan • Coimbatore"
    },
    {
      text: "The Butter Murukku and Royal Cashew Mixture have zero oily aftertaste because they strictly use cold-pressed groundnut oil. Truly tastes like home.",
      stars: 5,
      author: "Raghavan Iyer • Bengaluru"
    },
    {
      text: "Sent the Heritage Celebration Hamper to my parents for Diwali. Airtight packing kept the Motichoor Laddu soft and fragrant across cities.",
      stars: 5,
      author: "Meera Subramanian • Chennai"
    }
  ],
  blogs: [
    {
      id: "blog-a2-ghee",
      tag: "Ingredients",
      date: "Dec 2026",
      title: "Why Pure A2 Cow Ghee Makes All the Difference in Mysore Pak",
      excerpt: "Discover how slow-roasting Bengal gram flour in cultured A2 ghee creates that signature melt-in-mouth honeycomb texture.",
      image: "assets/images/mysore-pak.jpg"
    },
    {
      id: "blog-groundnut-oil",
      tag: "Savouries",
      date: "Nov 2026",
      title: "Cold-Pressed Groundnut Oil: The Secret Behind Crisp Murukku",
      excerpt: "Why we fry every batch of murukku, thattai, and kaara boondi in fresh unrefined groundnut oil—and never reuse cooking oil.",
      image: "assets/images/butter-murukku.jpg"
    },
    {
      id: "blog-festive-gifting",
      tag: "Gifting Guide",
      date: "Oct 2026",
      title: "How to Choose Sweet Hampers for Weddings & Corporate Milestones",
      excerpt: "From shelf-life planning to custom monogrammed sleeves, here is our checklist for stress-free bulk mithai gifting.",
      image: "assets/images/gifting-banner.jpg"
    }
  ]
};
