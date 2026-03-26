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
    background: '#0f0f12',
    card: '#17171c',
    text: '#f5f5f5',
    border: '#2a2a33',
    primary: '#8b5cf6'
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

      <Text style={styles.name} numberOfLines={2}>
        {item.Title}
      </Text>

      <Text style={styles.cardDescription}>Год: {item.Year}</Text>
      <Text style={styles.cardDescription}>Тип: {item.Type}</Text>

      <TouchableOpacity
        style={styles.secondaryButton}
        onPress={() => openDetails(item.imdbID)}
      >
        <Text style={styles.secondaryButtonText}>Подробнее</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.button}
        onPress={() => toggleFavorite(item)}
      >
        <Text style={styles.FavbuttonText}>
          {isFav ? 'Удалить ❤️' : 'Добавить 🤍'}
        </Text>
      </TouchableOpacity>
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

      <TextInput
        placeholder="Введите название фильма..."
        style={styles.input}
        value={search}
        onChangeText={setSearch}
        placeholderTextColor="#8b8b95"
      />

      <TouchableOpacity style={styles.bigButton} onPress={handleSearch}>
        <Text style={styles.buttonText}>Искать</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.historyButton}
        onPress={() => navigation.navigate('Favorites')}
      >
        <Text style={styles.buttonText}>Избранные</Text>
      </TouchableOpacity>

      <Text style={styles.resultText}>Найдено: {totalResults}</Text>

      {loading && filteredMovies.length === 0 ? (
        <ActivityIndicator size="large" color="#a78bfa" />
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
          ListEmptyComponent={
            <Text style={styles.emptyText}>Фильмы не найдены</Text>
          }
          ListFooterComponent={
            loading && filteredMovies.length > 0 ? (
              <ActivityIndicator size="small" color="#a78bfa" />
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
      <Text style={styles.title}>Детали фильма</Text>

      {loading || !movie ? (
        <ActivityIndicator size="large" color="#a78bfa" />
      ) : (
        <FlatList
          data={[movie]}
          keyExtractor={item => item.imdbID}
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
              <Text style={styles.cardId}>{movie.Year}</Text>

              <Text style={styles.detailsLabel}>Жанр</Text>
              <Text style={styles.detailsText}>{movie.Genre}</Text>

              <Text style={styles.detailsLabel}>Режиссёр</Text>
              <Text style={styles.detailsText}>{movie.Director}</Text>

              <Text style={styles.detailsLabel}>Актёры</Text>
              <Text style={styles.detailsText}>{movie.Actors}</Text>

              <Text style={styles.detailsLabel}>Страна</Text>
              <Text style={styles.detailsText}>{movie.Country}</Text>

              <Text style={styles.detailsLabel}>Длительность</Text>
              <Text style={styles.detailsText}>{movie.Runtime}</Text>

              <Text style={styles.detailsLabel}>Рейтинг IMDb</Text>
              <Text style={styles.detailsText}>{movie.imdbRating}</Text>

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
          headerStyle: { backgroundColor: '#111115' },
          headerTintColor: '#ffffff',
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: '#0f0f12' }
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
    padding: 20,
    paddingTop: 20,
    backgroundColor: '#0f0f12'
  },

  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 20,
    color: '#ffffff'
  },

  input: {
    borderWidth: 1,
    borderColor: '#2d2d36',
    backgroundColor: '#18181f',
    padding: 10,
    borderRadius: 10,
    marginBottom: 15,
    color: '#ffffff'
  },

  card: {
    borderWidth: 1,
    borderColor: '#2a2a33',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
    alignItems: 'center',
    backgroundColor: '#17171c'
  },

  detailsCard: {
    borderWidth: 1,
    borderColor: '#2a2a33',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    backgroundColor: '#17171c'
  },

  image: {
    width: 120,
    height: 180,
    borderRadius: 8,
    marginBottom: 10
  },

  detailsImage: {
    width: 220,
    height: 320,
    alignSelf: 'center',
    marginBottom: 10,
    borderRadius: 12
  },

  name: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
    textAlign: 'center'
  },

  detailsName: {
    fontSize: 26,
    fontWeight: '700',
    color: '#ffffff',
    textAlign: 'center'
  },

  cardId: {
    color: '#b3b3bd',
    marginBottom: 6,
    textAlign: 'center'
  },

  cardDescription: {
    color: '#d1d1d8',
    marginTop: 4,
    textAlign: 'center'
  },

  button: {
    marginTop: 8
  },

  buttonText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 16
  },

  FavbuttonText: {
    color: '#f5f5f5',
    fontWeight: 'bold',
    fontSize: 16
  },

  bigButton: {
    backgroundColor: '#8b5cf6',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10
  },

  secondaryButton: {
    backgroundColor: '#2563eb',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8
  },

  secondaryButtonText: {
    color: '#fff',
    fontWeight: '700'
  },

  historyButton: {
    backgroundColor: '#7c3aed',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10
  },

  detailsLabel: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 6,
    color: '#ffffff'
  },

  detailsText: {
    fontSize: 15,
    color: '#d4d4dc',
    marginBottom: 4
  },

  emptyText: {
    color: '#9a9aa5',
    marginTop: 10,
    textAlign: 'center'
  },

  resultText: {
    color: '#b8b8c2',
    marginBottom: 10,
    fontSize: 14
  }
})