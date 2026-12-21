
import { useEffect, useState } from "react";
import { apiRequest } from "../../api/client";
import EnrollButton from "../enrollment/EnrollButton";
export default function CatalogPage() {
  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [eventName, setEventName] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadCategories() {
  try {
    const response = await apiRequest("/discovery/categories");

    setCategories(Array.isArray(response) ? response : []);

  } catch (err) {
    setError(err.message || "Can't load categories.");
  }
}

  async function loadCatalog(nameValue = eventName, categoryValue = category) {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (nameValue.trim()) {
        params.append("eventName", nameValue.trim());
      }
      if (categoryValue) {
        params.append("categoryId", categoryValue); // CHANGED
      }

      const query = params.toString();
      const endpoint = query ? `/discovery/catalog?${query}` : "/discovery/catalog";
      const data = await apiRequest(endpoint);
      setEvents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Can't load event catalog.");
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCategories(); 
    loadCatalog("", "");
  }, []);

  function handleSubmit(e) {
    e.preventDefault();
    loadCatalog(eventName, category);
  }

  function handleReset() {
    setEventName("");
    setCategory("");
    loadCatalog("", "");
  }

  return (
    <div>
      <h2>Event catalog</h2>

      <form onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder="Search by name"
          value={eventName}
          onChange={(e) => setEventName(e.target.value)}
        />


        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>

        <button type="submit">Search</button>
        <button type="button" onClick={handleReset}>
          Clear
        </button>
      </form>

      {loading && <p>Loading events</p>}
      {error && <p>Error: {error}</p>}

      {!loading && !error && events.length === 0 && (
        <p>No events to be displayed</p>
      )}

      {!loading && !error && events.length > 0 && (
        <table border="1">
          <thead>
            <tr>
              <th>Title</th>
              <th>Category</th>
              <th>Date</th>
              <th>Location</th>
              <th>Seats (taken / max)</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id}>
                <td>{event.title}</td>
                <td>
                  {categories.find(
                    (cat) => cat.id === event.category_id
                  )?.name ?? event.category_name ?? event.category_id}
                </td>
                <td>
                  {event.start_time
                    ? new Date(event.start_time).toLocaleString("pl-PL")
                    : "-"}
                </td>
                <td>{event.location}</td>
                <td>
                  {event.enrolled_count} / {event.max_capacity}
                </td>
                <td>
                  <EnrollButton
                    eventId={event.id}
                    onSuccess={() => loadCatalog()}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
