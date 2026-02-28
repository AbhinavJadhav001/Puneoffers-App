/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  MapPin, 
  Search, 
  Clock, 
  Store, 
  PlusCircle, 
  User, 
  LayoutDashboard, 
  ChevronRight, 
  Heart, 
  Share2, 
  Filter,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Camera,
  BarChart3,
  Star
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI, Type } from "@google/genai";

// --- Types ---
interface Offer {
  id: number;
  shop_id: number;
  shop_name: string;
  shop_address: string;
  title: string;
  description: string;
  image_url: string;
  category: string;
  expires_at: string;
  created_at: string;
  lat: number;
  lng: number;
  views: number;
  avg_rating: number;
  rating_count: number;
}

interface StockUpdate {
  id: number;
  shop_id: number;
  shop_name: string;
  image_url: string;
  description: string;
  created_at: string;
}

interface Shop {
  id: number;
  owner_id: number;
  name: string;
  category: string;
  address: string;
  lat: number;
  lng: number;
  verified: number;
}

// --- Constants ---
const CATEGORIES = ['All', 'Food', 'Fashion', 'Electronics', 'Grocery', 'Services', 'Others'];
const PUNE_CENTER = { lat: 18.5204, lng: 73.8567 };

// --- AI Service ---
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

async function generateOfferCaption(shopName: string, offerDetails: string) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Generate a catchy, short (max 15 words) hyperlocal offer caption for a shop named "${shopName}". The offer is: "${offerDetails}". Make it sound urgent and exciting for customers in Pune.`,
    });
    return response.text?.trim() || "Amazing offer live now!";
  } catch (error) {
    console.error("AI Error:", error);
    return "Check out our latest offer!";
  }
}

async function generateProductImage(prompt: string) {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            text: `High quality, professional food/product photography of: ${prompt}. Clean background, appetizing, commercial style.`,
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1"
        }
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error) {
    console.error("Image Gen Error:", error);
    return null;
  }
}

// --- Components ---

const CountdownTimer = ({ expiryDate }: { expiryDate: string }) => {
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date().getTime();
      const distance = new Date(expiryDate).getTime() - now;

      if (distance < 0) {
        setTimeLeft('Expired');
        clearInterval(interval);
      } else {
        const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((distance % (1000 * 60)) / 1000);
        setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [expiryDate]);

  return (
    <div className="flex items-center gap-1 text-orange-600 font-mono text-xs font-bold bg-orange-50 px-2 py-1 rounded-full">
      <Clock size={12} />
      <span>{timeLeft}</span>
    </div>
  );
};

const OfferCard = ({ offer, onRate }: { offer: Offer, key?: React.Key, onRate: (offerId: number, rating: number) => void }) => {
  const [showRating, setShowRating] = useState(false);
  const [hoverRating, setHoverRating] = useState(0);

  return (
    <motion.div 
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl overflow-hidden shadow-sm border border-black/5 mb-4"
    >
      <div className="relative h-48 bg-gray-100">
        <img 
          src={offer.image_url || `https://picsum.photos/seed/${offer.id}/400/300`} 
          alt={offer.title}
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
        <div className="absolute top-3 right-3">
          <CountdownTimer expiryDate={offer.expires_at} />
        </div>
        <div className="absolute bottom-3 left-3 flex gap-2">
          <span className="bg-black/60 backdrop-blur-md text-white text-[10px] uppercase tracking-widest px-2 py-1 rounded-md font-semibold">
            {offer.category}
          </span>
          {offer.avg_rating > 0 && (
            <span className="bg-white/90 backdrop-blur-md text-indigo-600 text-[10px] px-2 py-1 rounded-md font-bold flex items-center gap-1">
              <Star size={10} fill="currentColor" /> {offer.avg_rating.toFixed(1)} ({offer.rating_count})
            </span>
          )}
        </div>
      </div>
      <div className="p-4">
        <div className="flex justify-between items-start mb-1">
          <h3 className="font-bold text-lg text-gray-900 leading-tight">{offer.title}</h3>
          <button className="text-gray-400 hover:text-red-500 transition-colors">
            <Heart size={20} />
          </button>
        </div>
        <p className="text-sm text-gray-600 mb-3 line-clamp-2">{offer.description}</p>
        
        <AnimatePresence>
          {showRating && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden mb-3"
            >
              <div className="flex items-center justify-center gap-2 py-2 bg-indigo-50 rounded-xl">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => {
                      onRate(offer.id, star);
                      setShowRating(false);
                    }}
                    className="transition-transform hover:scale-125"
                  >
                    <Star 
                      size={24} 
                      fill={(hoverRating || 0) >= star ? "#4f46e5" : "none"} 
                      className={(hoverRating || 0) >= star ? "text-indigo-600" : "text-indigo-300"}
                    />
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center justify-between pt-3 border-t border-gray-50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600">
              <Store size={16} />
            </div>
            <div>
              <p className="text-xs font-bold text-gray-900">{offer.shop_name}</p>
              <p className="text-[10px] text-gray-500 flex items-center gap-0.5">
                <MapPin size={8} /> {offer.shop_address}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button 
              onClick={() => setShowRating(!showRating)}
              className="text-indigo-600 text-xs font-bold px-3 py-2 rounded-full border border-indigo-100 hover:bg-indigo-50 transition-colors"
            >
              Rate
            </button>
            <button className="bg-indigo-600 text-white text-xs font-bold px-4 py-2 rounded-full hover:bg-indigo-700 transition-colors">
              View
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

// --- Main App ---

export default function App() {
  const [view, setView] = useState<'customer' | 'owner' | 'admin'>('customer');
  const [offers, setOffers] = useState<Offer[]>([]);
  const [stockUpdates, setStockUpdates] = useState<StockUpdate[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [shop, setShop] = useState<Shop | null>(null);
  const [isPosting, setIsPosting] = useState(false);
  const [isPostingStock, setIsPostingStock] = useState(false);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);

  // Mock User ID for demo
  const MOCK_USER_ID = 1;

  useEffect(() => {
    fetchOffers();
    fetchStock();
    fetchShop();
  }, [selectedCategory]);

  const fetchOffers = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/offers?category=${selectedCategory}`);
      const data = await res.json();
      setOffers(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStock = async () => {
    try {
      const res = await fetch('/api/stock');
      const data = await res.json();
      setStockUpdates(data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchShop = async () => {
    try {
      const res = await fetch(`/api/shops/${MOCK_USER_ID}`);
      const data = await res.json();
      setShop(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handlePostOffer = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!shop) return;
    
    const formData = new FormData(e.currentTarget);
    const payload = {
      shop_id: shop.id,
      title: formData.get('title'),
      description: formData.get('description'),
      category: formData.get('category'),
      duration_hours: Number(formData.get('duration')),
      image_url: generatedImageUrl || `https://picsum.photos/seed/${Date.now()}/400/300`
    };

    try {
      await fetch('/api/offers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      setIsPosting(false);
      setGeneratedImageUrl(null);
      fetchOffers();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRegisterShop = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const payload = {
      owner_id: MOCK_USER_ID,
      name: formData.get('name'),
      category: formData.get('category'),
      address: formData.get('address'),
      lat: PUNE_CENTER.lat,
      lng: PUNE_CENTER.lng
    };

    try {
      await fetch('/api/shops', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      fetchShop();
    } catch (err) {
      console.error(err);
    }
  };

  const handlePostStock = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!shop) return;
    
    const formData = new FormData(e.currentTarget);
    const payload = {
      shop_id: shop.id,
      description: formData.get('description'),
      image_url: generatedImageUrl || `https://picsum.photos/seed/stock-${Date.now()}/400/500`
    };

    try {
      await fetch('/api/stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      setIsPostingStock(false);
      setGeneratedImageUrl(null);
      fetchStock();
    } catch (err) {
      console.error(err);
    }
  };

  const handleGenerateImage = async (prompt: string) => {
    if (!prompt) return;
    setIsGeneratingImage(true);
    const url = await generateProductImage(prompt);
    setGeneratedImageUrl(url);
    setIsGeneratingImage(false);
  };

  const handleRateOffer = async (offerId: number, rating: number) => {
    try {
      await fetch('/api/ratings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: MOCK_USER_ID,
          offer_id: offerId,
          rating,
          comment: ''
        })
      });
      fetchOffers();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FB] text-gray-900 font-sans pb-20">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-bottom border-black/5 px-4 py-3">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200">
              <Sparkles size={20} />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight leading-none">PuneOffers</h1>
              <p className="text-[10px] text-gray-500 font-medium uppercase tracking-wider">Live Hyperlocal Deals</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button className="p-2 text-gray-400 hover:text-indigo-600 transition-colors">
              <Search size={20} />
            </button>
            <div className="w-8 h-8 rounded-full bg-gray-200 overflow-hidden border-2 border-white shadow-sm">
              <img src="https://api.dicebear.com/7.x/avataaars/svg?seed=Pune" alt="User" />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4">
        {view === 'customer' && (
          <>
            {/* Location Bar */}
            <div className="flex items-center gap-2 mb-6 bg-white p-3 rounded-2xl shadow-sm border border-black/5">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <MapPin size={16} />
              </div>
              <div className="flex-1">
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-tighter">Current Location</p>
                <p className="text-xs font-bold text-gray-800">Kothrud, Pune, Maharashtra</p>
              </div>
              <ChevronRight size={16} className="text-gray-300" />
            </div>

            {/* Categories */}
            <div className="flex gap-2 overflow-x-auto pb-4 no-scrollbar">
              {CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                    selectedCategory === cat 
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100' 
                    : 'bg-white text-gray-500 border border-black/5 hover:border-indigo-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* New Stock Arrivals */}
            {stockUpdates.length > 0 && (
              <div className="mb-8">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-black uppercase tracking-widest text-gray-400">New Stock Arrivals</h2>
                  <button className="text-xs font-bold text-indigo-600">View All</button>
                </div>
                <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
                  {stockUpdates.map(stock => (
                    <motion.div 
                      key={stock.id}
                      whileHover={{ y: -4 }}
                      className="flex-shrink-0 w-40 bg-white rounded-2xl overflow-hidden shadow-sm border border-black/5"
                    >
                      <div className="h-48 bg-gray-100 relative">
                        <img 
                          src={stock.image_url} 
                          alt={stock.description} 
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute top-2 left-2">
                          <span className="bg-indigo-600 text-white text-[8px] font-black uppercase px-1.5 py-0.5 rounded">New</span>
                        </div>
                      </div>
                      <div className="p-2">
                        <p className="text-[10px] font-bold text-gray-900 truncate">{stock.shop_name}</p>
                        <p className="text-[9px] text-gray-500 line-clamp-1">{stock.description}</p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* Offers Feed */}
            <div className="mt-2">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-black uppercase tracking-widest text-gray-400">Live Offers Nearby</h2>
                <button className="text-xs font-bold text-indigo-600 flex items-center gap-1">
                  <Filter size={14} /> Sort
                </button>
              </div>

              {loading ? (
                <div className="flex flex-col items-center justify-center py-20 opacity-50">
                  <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4"></div>
                  <p className="text-xs font-bold">Scanning Pune for deals...</p>
                </div>
              ) : offers.length > 0 ? (
                offers.map(offer => <OfferCard key={offer.id} offer={offer} onRate={handleRateOffer} />)
              ) : (
                <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-gray-200">
                  <Store className="mx-auto text-gray-300 mb-3" size={48} />
                  <p className="text-sm font-bold text-gray-500">No live offers in this category yet.</p>
                  <p className="text-xs text-gray-400 mt-1">Check back in a few minutes!</p>
                </div>
              )}
            </div>
          </>
        )}

        {view === 'owner' && (
          <div className="space-y-6">
            {!shop ? (
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-black/5">
                <h2 className="text-xl font-black mb-2">Register Your Shop</h2>
                <p className="text-sm text-gray-500 mb-6">Start posting live offers to nearby customers in Pune.</p>
                <form onSubmit={handleRegisterShop} className="space-y-4">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-gray-400 ml-1">Shop Name</label>
                    <input name="name" required className="w-full bg-gray-50 border border-black/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="e.g. Durga Cafe" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-gray-400 ml-1">Category</label>
                    <select name="category" className="w-full bg-gray-50 border border-black/5 rounded-xl px-4 py-3 text-sm outline-none">
                      {CATEGORIES.filter(c => c !== 'All').map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-gray-400 ml-1">Address</label>
                    <textarea name="address" required className="w-full bg-gray-50 border border-black/5 rounded-xl px-4 py-3 text-sm outline-none" placeholder="Shop address in Pune" rows={2} />
                  </div>
                  <button type="submit" className="w-full bg-indigo-600 text-white font-bold py-4 rounded-xl shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all">
                    Create Business Profile
                  </button>
                </form>
              </div>
            ) : (
              <>
                {/* Shop Dashboard */}
                <div className="bg-indigo-600 p-6 rounded-3xl text-white shadow-xl shadow-indigo-100 relative overflow-hidden">
                  <div className="relative z-10">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center">
                        <Store size={24} />
                      </div>
                      <div>
                        <h2 className="text-lg font-black leading-none">{shop.name}</h2>
                        <span className="text-[10px] font-bold uppercase tracking-widest opacity-70">{shop.category} • {shop.verified ? 'Verified' : 'Pending Verification'}</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-4 mt-6">
                      <div className="text-center">
                        <p className="text-xl font-black">1.2k</p>
                        <p className="text-[10px] uppercase font-bold opacity-70">Views</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xl font-black">48</p>
                        <p className="text-[10px] uppercase font-bold opacity-70">Saves</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xl font-black">12</p>
                        <p className="text-[10px] uppercase font-bold opacity-70">Visits</p>
                      </div>
                    </div>
                  </div>
                  <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-white/10 rounded-full blur-3xl"></div>
                </div>

                {isPosting ? (
                  <div className="bg-white p-6 rounded-3xl shadow-sm border border-black/5">
                    <div className="flex items-center gap-2 mb-6">
                      <button onClick={() => setIsPosting(false)} className="p-2 -ml-2 text-gray-400">
                        <ArrowLeft size={20} />
                      </button>
                      <h2 className="text-lg font-black">Create Live Offer</h2>
                    </div>
                    <form onSubmit={handlePostOffer} className="space-y-4">
                      <div>
                        <label className="text-[10px] font-bold uppercase text-gray-400 ml-1">Offer Title</label>
                        <div className="flex gap-2">
                          <input name="title" id="offer-title" required className="flex-1 bg-gray-50 border border-black/5 rounded-xl px-4 py-3 text-sm outline-none" placeholder="e.g. 50% Off on Cold Coffee" />
                          <button 
                            type="button"
                            onClick={() => {
                              const title = (document.getElementById('offer-title') as HTMLInputElement).value;
                              handleGenerateImage(title);
                            }}
                            disabled={isGeneratingImage}
                            className="bg-indigo-50 text-indigo-600 p-3 rounded-xl hover:bg-indigo-100 transition-colors disabled:opacity-50"
                          >
                            {isGeneratingImage ? <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" /> : <Camera size={20} />}
                          </button>
                        </div>
                      </div>
                      
                      {generatedImageUrl && (
                        <div className="relative rounded-2xl overflow-hidden border border-black/5 h-48">
                          <img src={generatedImageUrl} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          <button 
                            type="button"
                            onClick={() => setGeneratedImageUrl(null)}
                            className="absolute top-2 right-2 bg-black/50 text-white p-1 rounded-full backdrop-blur-md"
                          >
                            <AlertCircle size={16} />
                          </button>
                        </div>
                      )}

                      <div>
                        <label className="text-[10px] font-bold uppercase text-gray-400 ml-1">Description</label>
                        <textarea name="description" required className="w-full bg-gray-50 border border-black/5 rounded-xl px-4 py-3 text-sm outline-none" placeholder="Details about the offer..." rows={3} />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-[10px] font-bold uppercase text-gray-400 ml-1">Category</label>
                          <select name="category" className="w-full bg-gray-50 border border-black/5 rounded-xl px-4 py-3 text-sm outline-none">
                            {CATEGORIES.filter(c => c !== 'All').map(c => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold uppercase text-gray-400 ml-1">Duration (Hours)</label>
                          <select name="duration" className="w-full bg-gray-50 border border-black/5 rounded-xl px-4 py-3 text-sm outline-none">
                            <option value="2">2 Hours</option>
                            <option value="4">4 Hours</option>
                            <option value="8">8 Hours</option>
                            <option value="24">24 Hours</option>
                          </select>
                        </div>
                      </div>
                      <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100 flex items-center gap-3">
                        <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white">
                          <Sparkles size={18} />
                        </div>
                        <div className="flex-1">
                          <p className="text-xs font-bold text-indigo-900">AI Assist</p>
                          <p className="text-[10px] text-indigo-700">Gemini will optimize your caption for better reach.</p>
                        </div>
                      </div>
                      <button type="submit" className="w-full bg-indigo-600 text-white font-bold py-4 rounded-xl shadow-lg shadow-indigo-100">
                        Go Live Now
                      </button>
                    </form>
                  </div>
                ) : isPostingStock ? (
                  <div className="bg-white p-6 rounded-3xl shadow-sm border border-black/5">
                    <div className="flex items-center gap-2 mb-6">
                      <button onClick={() => setIsPostingStock(false)} className="p-2 -ml-2 text-gray-400">
                        <ArrowLeft size={20} />
                      </button>
                      <h2 className="text-lg font-black">Post New Stock</h2>
                    </div>
                    <form onSubmit={handlePostStock} className="space-y-4">
                      <div>
                        <label className="text-[10px] font-bold uppercase text-gray-400 ml-1">Stock Description</label>
                        <div className="flex gap-2">
                          <textarea name="description" id="stock-desc" required className="flex-1 bg-gray-50 border border-black/5 rounded-xl px-4 py-3 text-sm outline-none" placeholder="e.g. New Summer Collection Arrived!" rows={2} />
                          <button 
                            type="button"
                            onClick={() => {
                              const desc = (document.getElementById('stock-desc') as HTMLTextAreaElement).value;
                              handleGenerateImage(desc);
                            }}
                            disabled={isGeneratingImage}
                            className="bg-emerald-50 text-emerald-600 p-3 rounded-xl hover:bg-emerald-100 transition-colors h-fit disabled:opacity-50"
                          >
                            {isGeneratingImage ? <div className="w-5 h-5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" /> : <Camera size={20} />}
                          </button>
                        </div>
                      </div>

                      {generatedImageUrl && (
                        <div className="relative rounded-2xl overflow-hidden border border-black/5 h-48">
                          <img src={generatedImageUrl} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          <button 
                            type="button"
                            onClick={() => setGeneratedImageUrl(null)}
                            className="absolute top-2 right-2 bg-black/50 text-white p-1 rounded-full backdrop-blur-md"
                          >
                            <AlertCircle size={16} />
                          </button>
                        </div>
                      )}

                      <div className="p-6 border-2 border-dashed border-gray-200 rounded-2xl text-center">
                        <Camera className="mx-auto text-gray-300 mb-2" size={32} />
                        <p className="text-xs font-bold text-gray-400">Upload Stock Photos</p>
                        <p className="text-[10px] text-gray-300">JPG, PNG up to 5MB</p>
                      </div>
                      <button type="submit" className="w-full bg-indigo-600 text-white font-bold py-4 rounded-xl shadow-lg shadow-indigo-100">
                        Post Stock Update
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <button 
                        onClick={() => setIsPosting(true)}
                        className="bg-white p-4 rounded-2xl border-2 border-dashed border-indigo-200 flex flex-col items-center justify-center gap-2 text-indigo-600 font-bold hover:bg-indigo-50 transition-all"
                      >
                        <PlusCircle size={24} /> 
                        <span className="text-xs">Post Offer</span>
                      </button>
                      <button 
                        onClick={() => setIsPostingStock(true)}
                        className="bg-white p-4 rounded-2xl border-2 border-dashed border-emerald-200 flex flex-col items-center justify-center gap-2 text-emerald-600 font-bold hover:bg-emerald-50 transition-all"
                      >
                        <Camera size={24} /> 
                        <span className="text-xs">Post Stock</span>
                      </button>
                    </div>
                    
                    <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mt-8 mb-4">Active Offers</h3>
                    {offers.filter(o => o.shop_id === shop.id).map(offer => (
                      <div key={offer.id} className="bg-white p-4 rounded-2xl shadow-sm border border-black/5 flex items-center gap-4">
                        <img src={offer.image_url} className="w-16 h-16 rounded-xl object-cover" referrerPolicy="no-referrer" />
                        <div className="flex-1">
                          <h4 className="text-sm font-bold">{offer.title}</h4>
                          <div className="flex items-center gap-2 mt-1">
                            <CountdownTimer expiryDate={offer.expires_at} />
                            <span className="text-[10px] text-gray-400 flex items-center gap-0.5"><BarChart3 size={10} /> {offer.views} views</span>
                          </div>
                        </div>
                        <button className="p-2 text-gray-300 hover:text-red-500">
                          <AlertCircle size={18} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {view === 'admin' && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-black/5">
              <h2 className="text-xl font-black mb-4">Admin Dashboard</h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 p-4 rounded-2xl">
                  <p className="text-2xl font-black">124</p>
                  <p className="text-[10px] font-bold uppercase text-gray-400">Total Shops</p>
                </div>
                <div className="bg-gray-50 p-4 rounded-2xl">
                  <p className="text-2xl font-black">89</p>
                  <p className="text-[10px] font-bold uppercase text-gray-400">Live Offers</p>
                </div>
              </div>
            </div>

            <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-4">Pending Verifications</h3>
            <div className="space-y-3">
              {[1, 2].map(i => (
                <div key={i} className="bg-white p-4 rounded-2xl shadow-sm border border-black/5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center text-gray-400">
                      <Store size={20} />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold">New Shop {i}</h4>
                      <p className="text-[10px] text-gray-500">Kharadi, Pune</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button className="p-2 bg-emerald-50 text-emerald-600 rounded-lg"><CheckCircle2 size={18} /></button>
                    <button className="p-2 bg-red-50 text-red-600 rounded-lg"><AlertCircle size={18} /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-xl border-t border-black/5 px-6 py-3 z-50">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <button 
            onClick={() => setView('customer')}
            className={`flex flex-col items-center gap-1 transition-all ${view === 'customer' ? 'text-indigo-600' : 'text-gray-400'}`}
          >
            <div className={`p-1 rounded-lg ${view === 'customer' ? 'bg-indigo-50' : ''}`}>
              <LayoutDashboard size={20} />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-tighter">Explore</span>
          </button>
          <button 
            onClick={() => setView('owner')}
            className={`flex flex-col items-center gap-1 transition-all ${view === 'owner' ? 'text-indigo-600' : 'text-gray-400'}`}
          >
            <div className={`p-1 rounded-lg ${view === 'owner' ? 'bg-indigo-50' : ''}`}>
              <Store size={20} />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-tighter">My Shop</span>
          </button>
          <button 
            onClick={() => setView('admin')}
            className={`flex flex-col items-center gap-1 transition-all ${view === 'admin' ? 'text-indigo-600' : 'text-gray-400'}`}
          >
            <div className={`p-1 rounded-lg ${view === 'admin' ? 'bg-indigo-50' : ''}`}>
              <User size={20} />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-tighter">Admin</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
