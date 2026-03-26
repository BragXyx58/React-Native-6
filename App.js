import { useEffect, useMemo, useState } from 'react'
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  Image,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert
} from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import axios from 'axios'
import { NavigationContainer, DarkTheme } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'

const Stack = createNativeStackNavigator()

const API_KEY = '2829a7c'
const API_URL = 'https://www.omdbapi.com'
const FAVORITES_KEY = 'movie_favorites'

const MyDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#0b0f1a',
    card: '#111827',
    text: '#f9fafb',
    border: '#1f2937',
    primary: '#7c3aed'
  }
}

function MovieCard({ item, favorites, toggleFavorite, openDetails }) {
  const isFav = favorites.find(movie => movie.imdbID === item.imdbID)

  return (
    <View style={styles.card}>
      <Image
        source={{
          uri:
            item.Poster && item.Poster !== 'N/A'
              ? item.Poster
              : 'https://via.placeholder.com/300x450?text=No+Image'
        }}
        style={styles.image}
      />

      <View style={styles.cardContent}>
        <Text style={styles.name} numberOfLines={2}>
          {item.Title}
        </Text>

        <View style={styles.metaRow}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{item.Year}</Text>
          </View>

          <View style={styles.badgeSecondary}>
            <Text style={styles.badgeSecondaryText}>{item.Type}</Text>
          </View>
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => openDetails(item.imdbID)}
          >
            <Text style={styles.secondaryButtonText}>Подробнее</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.favoriteButton}
            onPress={() => toggleFavorite(item)}
          >
            <Text style={styles.favoriteButtonText}>
              {isFav ? '❤️' : '🤍'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  )
}

function HomeScreen({ navigation, favorites, toggleFavorite }) {
  const [movies, setMovies] = useState([])
  const [search, setSearch] = useState('Batman')
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [totalResults, setTotalResults] = useState(0)

  const fetchMovies = async (query, pageNumber = 1, reset = false) => {
    if (!query.trim()) {
      setMovies([])
      setHasMore(false)
      return
    }

    try {
      setLoading(true)

      const res = await axios.get(API_URL, {
        params: {
          apikey: API_KEY,
          s: query.trim(),
          page: pageNumber
        }
      })

      if (res.data.Response === 'False') {
        if (reset) {
          setMovies([])
          setTotalResults(0)
        }
        setHasMore(false)
        return
      }

      const newMovies = res.data.Search || []
      const total = Number(res.data.totalResults || 0)

      setTotalResults(total)
      setHasMore(pageNumber * 10 < total)

      if (reset) {
        setMovies(newMovies)
      } else {
        setMovies(prev => {
          const ids = new Set(prev.map(item => item.imdbID))
          const merged = [...prev]

          newMovies.forEach(item => {
            if (!ids.has(item.imdbID)) {
              merged.push(item)
            }
          })

          return merged
        })
      }
    } catch (error) {
      Alert.alert('Ошибка', 'Не удалось загрузить фильмы')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMovies('Batman', 1, true)
  }, [])

  const handleSearch = () => {
    setPage(1)
    fetchMovies(search, 1, true)
  }

  const loadMore = () => {
    if (loading || !hasMore) return
    const nextPage = page + 1
    setPage(nextPage)
    fetchMovies(search, nextPage, false)
  }

  const filteredMovies = useMemo(() => movies, [movies])

  const openDetails = imdbID => {
    navigation.navigate('MovieDetails', { imdbID })
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Movie Explorer</Text>

      <View style={styles.searchRow}>
        <TextInput
          placeholder="Введите название фильма..."
          style={styles.input}
          value={search}
          onChangeText={setSearch}
          placeholderTextColor="#6b7280"
        />

        <TouchableOpacity style={styles.searchButton} onPress={handleSearch}>
          <Text style={styles.searchButtonText}>Поиск</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.topActions}>
        <TouchableOpacity
          style={styles.topActionButton}
          onPress={() => navigation.navigate('Favorites')}
        >
          <Text style={styles.topActionText}>Избранные</Text>
        </TouchableOpacity>

        <View style={styles.resultsPill}>
          <Text style={styles.resultsPillText}>Найдено: {totalResults}</Text>
        </View>
      </View>

      {loading && filteredMovies.length === 0 ? (
        <ActivityIndicator size="large" color="#8b5cf6" />
      ) : (
        <FlatList
          data={filteredMovies}
          renderItem={({ item }) => (
            <MovieCard
              item={item}
              favorites={favorites}
              toggleFavorite={toggleFavorite}
              openDetails={openDetails}
            />
          )}
          keyExtractor={item => item.imdbID}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.emptyText}>Фильмы не найдены</Text>
          }
          ListFooterComponent={
            loading && filteredMovies.length > 0 ? (
              <ActivityIndicator size="small" color="#8b5cf6" />
            ) : null
          }
        />
      )}
    </View>
  )
}

function MovieDetailsScreen({ route, navigation, favorites, toggleFavorite }) {
  const { imdbID } = route.params
  const [movie, setMovie] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadMovieDetails()
  }, [imdbID])

  const loadMovieDetails = async () => {
    try {
      setLoading(true)

      const res = await axios.get(API_URL, {
        params: {
          apikey: API_KEY,
          i: imdbID,
          plot: 'full'
        }
      })

      if (res.data.Response === 'False') {
        Alert.alert('Ошибка', 'Не удалось загрузить детали фильма')
        navigation.goBack()
        return
      }

      setMovie(res.data)
    } catch (error) {
      Alert.alert('Ошибка', 'Не удалось загрузить детали фильма')
      navigation.goBack()
    } finally {
      setLoading(false)
    }
  }

  const isFav = favorites.find(item => item.imdbID === movie?.imdbID)

  return (
    <View style={styles.container}>
      {loading || !movie ? (
        <ActivityIndicator size="large" color="#8b5cf6" />
      ) : (
        <FlatList
          data={[movie]}
          keyExtractor={item => item.imdbID}
          showsVerticalScrollIndicator={false}
          renderItem={() => (
            <View style={styles.detailsCard}>
              <Image
                source={{
                  uri:
                    movie.Poster && movie.Poster !== 'N/A'
                      ? movie.Poster
                      : 'https://via.placeholder.com/300x450?text=No+Image'
                }}
                style={styles.detailsImage}
              />

              <Text style={styles.detailsName}>{movie.Title}</Text>

              <View style={styles.detailsMetaRow}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{movie.Year}</Text>
                </View>

                <View style={styles.badgeSecondary}>
                  <Text style={styles.badgeSecondaryText}>{movie.Runtime}</Text>
                </View>

                <View style={styles.badgeSecondary}>
                  <Text style={styles.badgeSecondaryText}>{movie.imdbRating} IMDb</Text>
                </View>
              </View>

              <Text style={styles.detailsLabel}>Жанр</Text>
              <Text style={styles.detailsText}>{movie.Genre}</Text>

              <Text style={styles.detailsLabel}>Режиссёр</Text>
              <Text style={styles.detailsText}>{movie.Director}</Text>

              <Text style={styles.detailsLabel}>Актёры</Text>
              <Text style={styles.detailsText}>{movie.Actors}</Text>

              <Text style={styles.detailsLabel}>Страна</Text>
              <Text style={styles.detailsText}>{movie.Country}</Text>

              <Text style={styles.detailsLabel}>Описание</Text>
              <Text style={styles.detailsText}>{movie.Plot}</Text>

              <TouchableOpacity
                style={styles.bigButton}
                onPress={() =>
                  toggleFavorite({
                    imdbID: movie.imdbID,
                    Title: movie.Title,
                    Year: movie.Year,
                    Type: movie.Type,
                    Poster: movie.Poster
                  })
                }
              >
                <Text style={styles.buttonText}>
                  {isFav ? 'Удалить из избранного' : 'Добавить в избранное'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        />
      )}
    </View>
  )
}

function FavoritesScreen({ navigation, favorites, toggleFavorite }) {
  const openDetails = imdbID => {
    navigation.navigate('MovieDetails', { imdbID })
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Избранные фильмы</Text>

      <FlatList
        data={favorites}
        renderItem={({ item }) => (
          <MovieCard
            item={item}
            favorites={favorites}
            toggleFavorite={toggleFavorite}
            openDetails={openDetails}
          />
        )}
        keyExtractor={item => item.imdbID}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>Пока нет избранных фильмов</Text>
        }
      />
    </View>
  )
}

export default function App() {
  const [favorites, setFavorites] = useState([])

  useEffect(() => {
    loadFavorites()
  }, [])

  useEffect(() => {
    saveFavorites()
  }, [favorites])

  const loadFavorites = async () => {
    try {
      const data = await AsyncStorage.getItem(FAVORITES_KEY)
      if (data) {
        setFavorites(JSON.parse(data))
      }
    } catch (error) {
      Alert.alert('Ошибка', 'Не удалось загрузить избранное')
    }
  }

  const saveFavorites = async () => {
    try {
      await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites))
    } catch (error) {
      Alert.alert('Ошибка', 'Не удалось сохранить избранное')
    }
  }

  const toggleFavorite = movie => {
    const exists = favorites.find(item => item.imdbID === movie.imdbID)

    if (exists) {
      setFavorites(prev => prev.filter(item => item.imdbID !== movie.imdbID))
    } else {
      setFavorites(prev => [...prev, movie])
    }
  }

  return (
    <NavigationContainer theme={MyDarkTheme}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: '#0b1220' },
          headerTintColor: '#f9fafb',
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: '#0b0f1a' }
        }}
      >
        <Stack.Screen name="Home" options={{ title: 'Movie Explorer' }}>
          {props => (
            <HomeScreen
              {...props}
              favorites={favorites}
              toggleFavorite={toggleFavorite}
            />
          )}
        </Stack.Screen>

        <Stack.Screen
          name="MovieDetails"
          options={{ title: 'Movie Details' }}
        >
          {props => (
            <MovieDetailsScreen
              {...props}
              favorites={favorites}
              toggleFavorite={toggleFavorite}
            />
          )}
        </Stack.Screen>

        <Stack.Screen
          name="Favorites"
          options={{ title: 'Favorites' }}
        >
          {props => (
            <FavoritesScreen
              {...props}
              favorites={favorites}
              toggleFavorite={toggleFavorite}
            />
          )}
        </Stack.Screen>
      </Stack.Navigator>
    </NavigationContainer>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
    backgroundColor: '#0b0f1a'
  },

  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#f9fafb'
  },

  subtitle: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 4,
    marginBottom: 18
  },

  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14
  },

  input: {
    flex: 1,
    height: 52,
    borderWidth: 1,
    borderColor: '#1f2937',
    backgroundColor: '#111827',
    borderRadius: 16,
    paddingHorizontal: 16,
    color: '#f9fafb',
    fontSize: 15,
    marginRight: 10
  },

  searchButton: {
    height: 52,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: '#7c3aed',
    justifyContent: 'center',
    alignItems: 'center'
  },

  searchButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14
  },

  topActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14
  },

  topActionButton: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1f2937',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14
  },

  topActionText: {
    color: '#f9fafb',
    fontWeight: '700'
  },

  resultsPill: {
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#1e293b',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999
  },

  resultsPillText: {
    color: '#cbd5e1',
    fontWeight: '600',
    fontSize: 13
  },

  listContent: {
    paddingBottom: 20
  },

  card: {
    flexDirection: 'row',
    backgroundColor: '#111827',
    borderRadius: 20,
    marginBottom: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1f2937'
  },

  image: {
    width: 105,
    height: 150,
    borderRadius: 16,
    backgroundColor: '#1f2937'
  },

  cardContent: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'space-between'
  },

  name: {
    fontSize: 19,
    fontWeight: '800',
    color: '#f9fafb',
    marginBottom: 10
  },

  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 14
  },

  badge: {
    backgroundColor: '#312e81',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    marginRight: 8,
    marginBottom: 8
  },

  badgeText: {
    color: '#e0e7ff',
    fontWeight: '700',
    fontSize: 12
  },

  badgeSecondary: {
    backgroundColor: '#1f2937',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    marginRight: 8,
    marginBottom: 8
  },

  badgeSecondaryText: {
    color: '#cbd5e1',
    fontWeight: '600',
    fontSize: 12,
    textTransform: 'capitalize'
  },

  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },

  secondaryButton: {
    flex: 1,
    backgroundColor: '#2563eb',
    paddingVertical: 11,
    borderRadius: 14,
    alignItems: 'center',
    marginRight: 10
  },

  secondaryButtonText: {
    color: '#fff',
    fontWeight: '700'
  },

  favoriteButton: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center'
  },

  favoriteButtonText: {
    fontSize: 20
  },

  detailsCard: {
    backgroundColor: '#111827',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1f2937',
    marginBottom: 24
  },

  detailsImage: {
    width: '100%',
    height: 460,
    borderRadius: 20,
    marginBottom: 16,
    backgroundColor: '#1f2937'
  },

  detailsName: {
    fontSize: 28,
    fontWeight: '800',
    color: '#f9fafb',
    marginBottom: 12,
    textAlign: 'center'
  },

  detailsMetaRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    marginBottom: 10
  },

  detailsLabel: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 12,
    marginBottom: 6,
    color: '#f9fafb'
  },

  detailsText: {
    fontSize: 15,
    lineHeight: 22,
    color: '#cbd5e1'
  },

  bigButton: {
    marginTop: 18,
    backgroundColor: '#7c3aed',
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center'
  },

  buttonText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 15
  },

  emptyText: {
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 24,
    fontSize: 15
  }
})