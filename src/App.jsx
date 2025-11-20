import React, { useState, useEffect } from "react";

// Mobile-first single-file React + Tailwind app
// - Tabs: Flashcards (spare-time), Shopping (per-person simple names + items), Expenses (manual spends)
// - People list is just names (addable). Shopping items are separate and reference personId.
// - Flashcard overlay shows an OpenStreetMap-powered lookup to get coordinates, embedded map, quick open in Google Maps
// - All data stored in localStorage
// - CSV export (shopping + expenses + budget summary)

const STORAGE_KEY = "kl_itinerary_v2";

const DEFAULT_STATE = {
  hotel: "Furama Bukit Bintang, Kuala Lumpur",
  plannedItinerary: [
    { day: 1, title: "Arrival — Putrajaya city tour then check-in", timeRange: "--" },
    { day: 2, title: "Genting Highlands + Batu Caves", timeRange: "--" },
    { day: 3, title: "Sunway full-day park(s)", timeRange: "--" },
    { day: 4, title: "KL city tour + Twin Tower entrance + departure", timeRange: "--" },
  ],
  spareThingsToDo: [
    { id: 1, title: "Pavilion KL", desc: "High-end + mid-range shopping, cafes", placeQuery: "Pavilion Kuala Lumpur", visited:false },
    { id: 2, title: "Jalan Alor", desc: "Night food market, quick eats", placeQuery: "Jalan Alor, Bukit Bintang", visited:false },
    { id: 3, title: "Berjaya Times Square", desc: "Affordable clothes, large mall & theme park", placeQuery: "Berjaya Times Square", visited:false },
    { id: 4, title: "Petaling Street", desc: "Souvenirs, bargains, street food", placeQuery: "Petaling Street Kuala Lumpur", visited:false },
    { id: 5, title: "Lot 10 / Sungei Wang", desc: "Budget fashion & local brands", placeQuery: "Lot 10 shopping mall Kuala Lumpur", visited:false },
  ],
  // peopleList - now simple: id + name
  peopleList: [
    { id: 'me', name: 'Me' },
    { id: 'dad', name: 'Dad' },
    { id: 'mom', name: 'Mom' }
  ],
  // shoppingItems separate: {id, personId, name, qty, est, bought}
  shoppingItems: [
    // example prefilled
    { id: 's1', personId: 'dad', name: 'Denim jacket', qty:1, est:3000, bought:false },
    { id: 's2', personId: 'dad', name: 'Crocs', qty:1, est:2000, bought:false },
  ],
  // expenses: {id, category, note, amount, date}
  expenses: [],
  alcohol: {airportBuy_l:2, dutyfree_l:2, note:"Check your home-country customs allowance before buying"},
  budgetINR: 30000,
};

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return DEFAULT_STATE;
  try { return Object.assign({}, DEFAULT_STATE, JSON.parse(raw)); }
  catch(e){ console.warn('loadState failed', e); return DEFAULT_STATE; }
}

export default function App(){
  const [state, setState] = useState(loadState);
  const [activeTab, setActiveTab] = useState('flashcards');
  const [selectedPlace, setSelectedPlace] = useState(null); // for overlay
  const [peopleName, setPeopleName] = useState('');
  const [newItem, setNewItem] = useState({ personId: state.peopleList[0]?.id || '', name:'', qty:1, est:500 });
  const [expenseForm, setExpenseForm] = useState({ category:'Shopping', note:'', amount:0 });

  useEffect(()=>{ saveState(state); }, [state]);

  // Derived calculations
  const totalShopping = state.shoppingItems.reduce((s,i)=>s + (i.est||0) * (i.qty||1), 0);
  const totalExpenses = state.expenses.reduce((s,e)=>s + Number(e.amount||0), 0);
  const estimatedSpent = totalShopping + totalExpenses;
  const remaining = state.budgetINR - estimatedSpent;

  // People actions
  function addPerson(){
    if(!peopleName.trim()) return;
    const id = 'p' + Date.now();
    const cloned = JSON.parse(JSON.stringify(state));
    cloned.peopleList.push({ id, name: peopleName.trim() });
    setState(cloned);
    setPeopleName('');
    setNewItem(n=>({ ...n, personId: id }));
  }

  function removePerson(id){
    if(!confirm('Remove person and their shopping items?')) return;
    const cloned = JSON.parse(JSON.stringify(state));
    cloned.peopleList = cloned.peopleList.filter(p=>p.id!==id);
    cloned.shoppingItems = cloned.shoppingItems.filter(s=>s.personId!==id);
    setState(cloned);
  }

  // Shopping actions
  function addShoppingItem(e){
    e.preventDefault();
    if(!newItem.name.trim() || !newItem.personId) return;
    const cloned = JSON.parse(JSON.stringify(state));
    cloned.shoppingItems.push({ id: 's'+Date.now(), personId: newItem.personId, name: newItem.name.trim(), qty: Number(newItem.qty||1), est: Number(newItem.est||0), bought:false });
    setState(cloned);
    setNewItem({...newItem, name:'', qty:1, est:500});
  }
  function toggleBought(id){
    const cloned = JSON.parse(JSON.stringify(state));
    const it = cloned.shoppingItems.find(s=>s.id===id); if(!it) return; it.bought = !it.bought; setState(cloned);
  }
  function removeShoppingItem(id){ const cloned = JSON.parse(JSON.stringify(state)); cloned.shoppingItems = cloned.shoppingItems.filter(s=>s.id!==id); setState(cloned); }

  // Expenses actions
  function addExpense(e){ e.preventDefault(); if(!expenseForm.amount) return; const cloned = JSON.parse(JSON.stringify(state)); cloned.expenses.push({ id:'e'+Date.now(), category: expenseForm.category, note: expenseForm.note, amount: Number(expenseForm.amount), date: new Date().toISOString() }); setState(cloned); setExpenseForm({ category:'Shopping', note:'', amount:0 }); }

  // Flashcard overlay: fetch coords using Nominatim (OpenStreetMap)
  async function openPlaceOverlay(place){
    setSelectedPlace({ ...place, loading:true, coords:null, details:null });
    try{
      const q = encodeURIComponent(place.placeQuery || place.title);
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${q}`);
      const data = await res.json();
      if(data && data.length){
        const first = data[0];
        setSelectedPlace(prev => ({ ...prev, loading:false, coords: { lat:first.lat, lon:first.lon }, details: first }));
      } else {
        setSelectedPlace(prev=>({ ...prev, loading:false, coords:null, details: null }));
      }
    }catch(err){
      console.warn('geocode error',err);
      setSelectedPlace(prev=>({ ...prev, loading:false, coords:null, details: null }));
    }
  }

  function openInGoogleMaps(lat, lon){
    if(!lat || !lon) return; const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`; window.open(url, '_blank');
  }

  // Export CSV of shopping + expenses + summary
  function exportCSV(){
    const rows = [];
    rows.push(['Shopping Items']);
    rows.push(['Person','Item','Qty','Est INR','Bought']);
    state.shoppingItems.forEach(si=>{
      const p = state.peopleList.find(x=>x.id===si.personId);
      rows.push([p?.name||'Unknown', si.name, si.qty, si.est, si.bought ? 'Yes' : 'No']);
    });
    rows.push([]);
    rows.push(['Expenses']);
    rows.push(['Category','Note','Amount INR','Date']);
    state.expenses.forEach(ex=> rows.push([ex.category, ex.note, ex.amount, ex.date]));
    rows.push([]);
    rows.push(['Summary']);
    rows.push(['Budget INR', state.budgetINR]);
    rows.push(['Total Shopping (est)', totalShopping]);
    rows.push(['Total Extra Spent', totalExpenses]);
    rows.push(['Estimated Spent', estimatedSpent]);
    rows.push(['Remaining', remaining]);

    const csv = rows.map(r => r.map(cell => '"' + String(cell || '').replace(/"/g,'""') + '"').join(',')).join('');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'kl_trip_export_'+Date.now()+'.csv'; a.click(); URL.revokeObjectURL(url);
  }

  function resetAll(){ if(!confirm('Reset all saved trip data?')) return; localStorage.removeItem(STORAGE_KEY); setState(DEFAULT_STATE); }

  // UI
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 to-slate-800 text-slate-100 p-4 font-sans">
      <div className="max-w-md mx-auto bg-slate-900/60 backdrop-blur rounded-2xl p-4 shadow-lg">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold">KL Trip — Mobile Planner</h1>
            <div className="text-xs text-slate-400">Hotel: {state.hotel}</div>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-400">Budget</div>
            <div className="font-semibold">₹{state.budgetINR.toLocaleString()}</div>
          </div>
        </header>

        {/* Tabs */}
        <div className="mt-4">
          <div className="flex gap-1 bg-slate-800 rounded p-1">
            <Tab name="Flashcards" id="flashcards" active={activeTab} setActive={setActiveTab} />
            <Tab name="Shopping" id="shopping" active={activeTab} setActive={setActiveTab} />
            <Tab name="Expenses" id="expenses" active={activeTab} setActive={setActiveTab} />
          </div>

          <div className="mt-4">
            {activeTab==='flashcards' && (
              <div>
                <div className="text-xs text-slate-400 mb-2">Spare-time places (tap to open details)</div>
                <div className="space-y-2">
                  {state.spareThingsToDo.map(p=> (
                    <button key={p.id} onClick={()=>openPlaceOverlay(p)} className={`w-full text-left p-3 rounded-lg ${p.visited? 'bg-slate-800/30 border border-green-600':'bg-slate-800/20'} `}>
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-medium">{p.title}</div>
                          <div className="text-xs text-slate-400">{p.desc}</div>
                        </div>
                        <div className="text-xs text-slate-300">{p.visited? 'Visited':'Tap'}</div>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <button onClick={()=>{ const cloned=JSON.parse(JSON.stringify(state)); cloned.spareThingsToDo.forEach(s=>s.visited=true); setState(cloned);} } className="flex-1 px-3 py-2 text-xs rounded bg-indigo-600">Mark all visited</button>
                  <button onClick={()=>{ const cloned=JSON.parse(JSON.stringify(state)); cloned.spareThingsToDo.forEach(s=>s.visited=false); setState(cloned);} } className="px-3 py-2 text-xs rounded bg-slate-700">Reset</button>
                </div>
              </div>
            )}

            {activeTab==='shopping' && (
              <div>
                <div className="text-xs text-slate-400 mb-2">People (tap to remove). Add people first, then add items referencing them.</div>
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {state.peopleList.map(p=> (
                    <div key={p.id} className="flex items-center gap-2 bg-slate-800/30 px-3 py-1 rounded">
                      <div className="text-sm">{p.name}</div>
                      <button onClick={()=>removePerson(p.id)} className="text-xs bg-rose-600 px-2 py-1 rounded">Remove</button>
                    </div>
                  ))}
                </div>
                <form onSubmit={(e)=>{ e.preventDefault(); addPerson(); }} className="mt-2 flex gap-2">
                  <input value={peopleName} onChange={e=>setPeopleName(e.target.value)} placeholder="Add person name" className="flex-1 px-2 py-2 rounded bg-slate-800 text-sm" />
                  <button className="px-3 py-2 rounded bg-indigo-600 text-sm">Add</button>
                </form>

                <hr className="my-3 border-slate-700" />

                <form onSubmit={addShoppingItem} className="space-y-2">
                  <div className="text-xs text-slate-400">Add shopping item</div>
                  <div className="flex gap-2">
                    <select value={newItem.personId} onChange={e=>setNewItem({...newItem, personId:e.target.value})} className="px-2 py-2 rounded bg-slate-800 text-sm">
                      <option value="">Select person</option>
                      {state.peopleList.map(p=> <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    <input value={newItem.name} onChange={e=>setNewItem({...newItem, name:e.target.value})} placeholder="Item name" className="flex-1 px-2 py-2 rounded bg-slate-800 text-sm" />
                  </div>
                  <div className="flex gap-2">
                    <input value={newItem.qty} onChange={e=>setNewItem({...newItem, qty:e.target.value})} type="number" min={1} className="w-20 px-2 py-2 rounded bg-slate-800 text-sm" />
                    <input value={newItem.est} onChange={e=>setNewItem({...newItem, est:e.target.value})} type="number" min={0} className="w-32 px-2 py-2 rounded bg-slate-800 text-sm" />
                    <button className="px-3 py-2 rounded bg-green-600 text-sm">Add Item</button>
                  </div>
                </form>

                <div className="mt-3">
                  <div className="text-xs text-slate-400">Shopping list</div>
                  <div className="space-y-2 mt-2">
                    {state.shoppingItems.map(si=>{
                      const p = state.peopleList.find(x=>x.id===si.personId);
                      return (
                        <div key={si.id} className="p-3 rounded bg-slate-800/20 flex justify-between items-center">
                          <div>
                            <div className={`${si.bought? 'line-through text-slate-400':'font-medium'}`}>{si.name} <span className="text-xs text-slate-400">x{si.qty}</span></div>
                            <div className="text-xs text-slate-400">For: {p?.name || '—'} • Est ₹{si.est}</div>
                          </div>
                          <div className="flex flex-col gap-2">
                            <button onClick={()=>toggleBought(si.id)} className={`px-2 py-1 rounded text-xs ${si.bought? 'bg-green-600':'bg-slate-700'}`}>{si.bought? 'Bought':'Mark'}</button>
                            <button onClick={()=>removeShoppingItem(si.id)} className="px-2 py-1 rounded text-xs bg-rose-600">Remove</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-3 text-xs text-slate-300">
                  <div>Estimated shopping total: ₹{totalShopping}</div>
                </div>
              </div>
            )}

            {activeTab==='expenses' && (
              <div>
                <div className="text-xs text-slate-400 mb-2">Track expenses on the go — these are added to the final balance sheet.</div>
                <form onSubmit={addExpense} className="space-y-2">
                  <div className="flex gap-2">
                    <select value={expenseForm.category} onChange={e=>setExpenseForm({...expenseForm, category:e.target.value})} className="px-2 py-2 rounded bg-slate-800 text-sm">
                      <option>Shopping</option>
                      <option>Food</option>
                      <option>Transport</option>
                      <option>Other</option>
                    </select>
                    <input value={expenseForm.amount} onChange={e=>setExpenseForm({...expenseForm, amount:e.target.value})} placeholder="Amount INR" type="number" className="flex-1 px-2 py-2 rounded bg-slate-800 text-sm" />
                  </div>
                  <input value={expenseForm.note} onChange={e=>setExpenseForm({...expenseForm, note:e.target.value})} placeholder="Note (what it was)" className="w-full px-2 py-2 rounded bg-slate-800 text-sm" />
                  <div className="flex gap-2">
                    <button className="px-3 py-2 rounded bg-indigo-600">Add Expense</button>
                    <button type="button" onClick={()=>{ setExpenseForm({ category:'Shopping', note:'', amount:0 }); }} className="px-3 py-2 rounded bg-slate-700">Reset</button>
                    <button type="button" onClick={exportCSV} className="ml-auto px-3 py-2 rounded bg-green-600">Export CSV</button>
                  </div>
                </form>

                <div className="mt-3">
                  <div className="text-xs text-slate-400">Recent expenses</div>
                  <div className="space-y-2 mt-2">
                    {state.expenses.slice().reverse().map(ex=> (
                      <div key={ex.id} className="p-3 rounded bg-slate-800/20 flex justify-between items-center">
                        <div>
                          <div className="font-medium">{ex.category} • ₹{ex.amount}</div>
                          <div className="text-xs text-slate-400">{ex.note} • {new Date(ex.date).toLocaleString()}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-3 text-xs text-slate-300">
                  <div>Total extra spent: ₹{totalExpenses}</div>
                  <div className={`font-semibold mt-1 ${remaining<0? 'text-rose-400':'text-green-300'}`}>Remaining: ₹{remaining}</div>
                </div>
              </div>
            )}
          </div>
        </div>

        <footer className="mt-4 text-xs text-slate-400 flex gap-2">
          <button onClick={resetAll} className="px-3 py-2 rounded bg-rose-600">Reset All</button>
          <button onClick={exportCSV} className="px-3 py-2 rounded bg-green-600">Export Final Balance Sheet</button>
          <div className="ml-auto text-right">
            <div className="text-xs">Estimated spent</div>
            <div className="font-semibold">₹{estimatedSpent}</div>
          </div>
        </footer>
      </div>

      {/* Overlay for selected place */}
      {selectedPlace && (
        <div className="fixed inset-0 z-40 flex items-end md:items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={()=>setSelectedPlace(null)} />
          <div className="relative z-50 w-full max-w-md bg-slate-900 rounded-xl p-4">
            <div className="flex justify-between items-start">
              <div>
                <div className="font-semibold text-lg">{selectedPlace.title}</div>
                <div className="text-xs text-slate-400">{selectedPlace.desc}</div>
              </div>
              <button onClick={()=>setSelectedPlace(null)} className="text-sm bg-rose-600 px-2 py-1 rounded">Close</button>
            </div>

            <div className="mt-3">
              {selectedPlace.loading && <div className="text-xs text-slate-400">Finding coordinates…</div>}
              {selectedPlace.coords ? (
                <div>
                  <div className="text-xs text-slate-400">Coordinates (approx):</div>
                  <div className="font-mono mt-1">{selectedPlace.coords.lat}, {selectedPlace.coords.lon}</div>
                  <div className="mt-2">
                    <iframe title="map" src={`https://www.openstreetmap.org/export/embed.html?bbox=${Number(selectedPlace.coords.lon)-0.01}%2C${Number(selectedPlace.coords.lat)-0.01}%2C${Number(selectedPlace.coords.lon)+0.01}%2C${Number(selectedPlace.coords.lat)+0.01}&layer=mapnik&marker=${selectedPlace.coords.lat}%2C${selectedPlace.coords.lon}`} className="w-full h-40 rounded" />
                  </div>
                  <div className="mt-2 flex gap-2">
                    <button onClick={()=>openInGoogleMaps(selectedPlace.coords.lat, selectedPlace.coords.lon)} className="flex-1 px-3 py-2 rounded bg-indigo-600 text-sm">Open in Google Maps</button>
                    <button onClick={()=>{ navigator.clipboard?.writeText(`${selectedPlace.coords.lat}, ${selectedPlace.coords.lon}`); alert('Coordinates copied'); }} className="px-3 py-2 rounded bg-slate-700 text-sm">Copy</button>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-400">No coordinates found. Use 'Open in Google Maps' to search manually.</div>
              )}

              <div className="mt-3 text-sm text-slate-300">What to do here:</div>
              <ul className="text-xs text-slate-400 list-disc pl-4 mt-2">
                <li>Shop local & international brands (check Pavilion / Lot10 for specific stores)</li>
                <li>Grab quick street food (Jalan Alor) — great for evening spare time</li>
                <li>Look for souvenirs at Petaling Street (bargaining accepted)</li>
              </ul>

              <div className="mt-3 flex gap-2">
                <button onClick={()=>{ const cloned=JSON.parse(JSON.stringify(state)); const x = cloned.spareThingsToDo.find(s=>s.id===selectedPlace.id); if(x) x.visited = true; setState(cloned); setSelectedPlace(null); }} className="flex-1 px-3 py-2 rounded bg-green-600">Mark Visited</button>
                <button onClick={()=>openInGoogleMaps(selectedPlace.coords?.lat, selectedPlace.coords?.lon)} className="px-3 py-2 rounded bg-indigo-600">Open Maps</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Tab({ name, id, active, setActive }){
  const isActive = active === id;
  return (
    <button onClick={()=>setActive(id)} className={`flex-1 text-center px-3 py-2 rounded text-sm ${isActive? 'bg-indigo-600':'bg-transparent text-slate-300'}`}>{name}</button>
  );
}
