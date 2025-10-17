"use client"

import { useState } from "react"
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Image,
    TextInput,
    ScrollView,
    Alert,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import * as ImagePicker from "expo-image-picker"
import * as FileSystem from "expo-file-system"
import { postAPI, userAPI } from "../../services/api"
import { useRouter } from "expo-router"

export default function PostScreen() {
    const router = useRouter()
    const [image, setImage] = useState<string | null>(null)
    const [caption, setCaption] = useState("")
    const [stars, setStars] = useState(0)
    const [isPromoRequest, setIsPromoRequest] = useState(false)
    const [promoOfferIdea, setPromoOfferIdea] = useState("")
    const [loading, setLoading] = useState(false)
    const [restaurantQuery, setRestaurantQuery] = useState("")
    const [restaurantResults, setRestaurantResults] = useState<any[]>([])
    const [restaurantLoading, setRestaurantLoading] = useState(false)
    const [selectedRestaurant, setSelectedRestaurant] = useState<{
        _id: string
        profile_name: string
        handle: string
    } | null>(null)

    function asDataUri(base64: string, mime = "image/jpeg") {
        return `data:${mime};base64,${base64}`
    }

    async function uriToBase64Web(uri: string): Promise<string> {
        // fetch -> blob -> FileReader -> dataURL -> strip prefix
        const res = await fetch(uri)
        const blob = await res.blob()
        const reader = new FileReader()
        const base64: string = await new Promise((resolve, reject) => {
            reader.onloadend = () => resolve(String(reader.result))
            reader.onerror = reject
            reader.readAsDataURL(blob)
        })
        return base64.replace(/^data:[^;]+;base64,/, "")
    }

    const pickImage = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync()
        if (status !== "granted") {
            Alert.alert("Permission needed", "Please grant camera roll permissions")
            return
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.7,
            base64: true,
        })

        if (!result.canceled && result.assets && result.assets[0]?.uri) {
            const asset = result.assets[0]
            try {
                if (asset.base64) {
                    setImage(asDataUri(asset.base64))
                } else {
                    // Try native FS read first
                    try {
                        const base64 = await FileSystem.readAsStringAsync(asset.uri, {
                            encoding: FileSystem.EncodingType.Base64,
                        })
                        setImage(asDataUri(base64))
                    } catch {
                        const base64 = await uriToBase64Web(asset.uri)
                        setImage(asDataUri(base64))
                    }
                }
            } catch {
                Alert.alert("Error", "Could not load selected image")
            }
        }
    }

    const takePhoto = async () => {
        const { status } = await ImagePicker.requestCameraPermissionsAsync()
        if (status !== "granted") {
            Alert.alert("Permission needed", "Please grant camera permissions")
            return
        }

        const result = await ImagePicker.launchCameraAsync({
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.7,
            base64: true,
        })

        if (!result.canceled && result.assets && result.assets[0]?.uri) {
            const asset = result.assets[0]
            try {
                if (asset.base64) {
                    setImage(asDataUri(asset.base64))
                } else {
                    try {
                        const base64 = await FileSystem.readAsStringAsync(asset.uri, {
                            encoding: FileSystem.EncodingType.Base64,
                        })
                        setImage(asDataUri(base64))
                    } catch {
                        const base64 = await uriToBase64Web(asset.uri)
                        setImage(asDataUri(base64))
                    }
                }
            } catch {
                Alert.alert("Error", "Could not load photo")
            }
        }
    }

    const searchRestaurants = async (q: string) => {
        setRestaurantQuery(q)
        if (q.trim().length < 2) {
            setRestaurantResults([])
            return
        }
        setRestaurantLoading(true)
        try {
            const res = await userAPI.searchUsers(q.trim(), "Restaurant")
            setRestaurantResults(res.data)
        } catch (e) {
            // no-op
        } finally {
            setRestaurantLoading(false)
        }
    }

    const handlePost = async () => {
        if (!image) {
            Alert.alert("Error", "Please select an image")
            return
        }

        if (!caption) {
            Alert.alert("Error", "Please add a caption")
            return
        }

        if (isPromoRequest && !promoOfferIdea) {
            Alert.alert("Error", "Please describe your promo offer idea")
            return
        }

        setLoading(true)
        try {
            const imagePayload = image!.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "")

            await postAPI.createPost({
                image_base64: imagePayload,
                caption,
                stars: stars > 0 ? stars : undefined,
                is_promotion_request: isPromoRequest,
                promotion_offer_idea: promoOfferIdea || undefined,
                restaurant_tagged_id: selectedRestaurant?._id,
            })

            Alert.alert("Success", "Post created successfully!")

            // Reset form
            setImage(null)
            setCaption("")
            setStars(0)
            setIsPromoRequest(false)
            setPromoOfferIdea("")
            setSelectedRestaurant(null)
            setRestaurantQuery("")

            // Navigate to feed
            router.push("/(tabs)/feed")
        } catch (error: any) {
            Alert.alert("Error", error.response?.data?.detail || "Failed to create post")
        } finally {
            setLoading(false)
        }
    }

    return (
        <SafeAreaView style={styles.container} edges={["top"]}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.keyboardView}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => router.back()}>
                        <Ionicons name="close" size={28} color="#fff" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>New Post</Text>
                    <TouchableOpacity onPress={handlePost} disabled={loading || !image || !caption}>
                        {loading ? (
                            <ActivityIndicator color="#FF6B6B" />
                        ) : (
                            <Text style={[styles.postButton, (!image || !caption) && styles.postButtonDisabled]}>Post</Text>
                        )}
                    </TouchableOpacity>
                </View>

                <ScrollView contentContainerStyle={styles.content}>
                    {!image ? (
                        <View style={styles.imagePicker}>
                            <Ionicons name="image" size={64} color="#666" />
                            <Text style={styles.imagePickerText}>Select a photo</Text>
                            <View style={styles.imageButtons}>
                                <TouchableOpacity style={styles.imageButton} onPress={pickImage}>
                                    <Ionicons name="images" size={24} color="#fff" />
                                    <Text style={styles.imageButtonText}>Gallery</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.imageButton} onPress={takePhoto}>
                                    <Ionicons name="camera" size={24} color="#fff" />
                                    <Text style={styles.imageButtonText}>Camera</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    ) : (
                        <View style={styles.imageContainer}>
                            <Image source={{ uri: image! }} style={styles.selectedImage} />
                            <TouchableOpacity style={styles.removeImage} onPress={() => setImage(null)}>
                                <Ionicons name="close-circle" size={32} color="#FF6B6B" />
                            </TouchableOpacity>
                        </View>
                    )}

                    <View style={styles.form}>
                        <TextInput
                            style={styles.captionInput}
                            placeholder="Write a caption..."
                            placeholderTextColor="#666"
                            value={caption}
                            onChangeText={setCaption}
                            multiline
                        />

                        <View style={styles.ratingContainer}>
                            <Text style={styles.label}>Rating (optional)</Text>
                            <View style={styles.stars}>
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <TouchableOpacity key={star} onPress={() => setStars(star)}>
                                        <Ionicons name={star <= stars ? "star" : "star-outline"} size={32} color="#FFD700" />
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>

                        <TouchableOpacity style={styles.promoToggle} onPress={() => setIsPromoRequest(!isPromoRequest)}>
                            <Ionicons name={isPromoRequest ? "checkbox" : "square-outline"} size={24} color="#FF6B6B" />
                            <Text style={styles.promoToggleText}>Request Promotion Code</Text>
                        </TouchableOpacity>

                        {isPromoRequest && (
                            <View style={styles.promoSection}>
                                <Text style={styles.promoHint}>Describe your offer idea (e.g.,15% off any pizza)</Text>
                                <TextInput
                                    style={styles.promoInput}
                                    placeholder="Your offer idea..."
                                    placeholderTextColor="#666"
                                    value={promoOfferIdea}
                                    onChangeText={setPromoOfferIdea}
                                    multiline
                                />
                                <Text style={styles.promoNote}>
                                    Your post will be shared with the promo code upon restaurant approval
                                </Text>
                            </View>
                        )}

                        <View style={styles.tagSection}>
                            <Text style={styles.label}>Tag a restaurant (optional)</Text>
                            {!selectedRestaurant ? (
                                <View style={styles.searchRow}>
                                    <Ionicons name="restaurant" size={20} color="#FF6B6B" />
                                    <TextInput
                                        style={styles.searchInput}
                                        placeholder="Search restaurants by name or handle"
                                        placeholderTextColor="#666"
                                        value={restaurantQuery}
                                        onChangeText={searchRestaurants}
                                        autoCapitalize="none"
                                    />
                                    {restaurantLoading ? <ActivityIndicator color="#FF6B6B" /> : null}
                                </View>
                            ) : (
                                <View style={styles.selectedPill}>
                                    <Ionicons name="restaurant" size={16} color="#fff" />
                                    <Text style={styles.selectedText}>
                                        {selectedRestaurant.profile_name} ({selectedRestaurant.handle})
                                    </Text>
                                    <TouchableOpacity
                                        onPress={() => {
                                            setSelectedRestaurant(null)
                                            setRestaurantQuery("")
                                        }}
                                    >
                                        <Ionicons name="close-circle" size={18} color="#FF6B6B" />
                                    </TouchableOpacity>
                                </View>
                            )}

                            {!selectedRestaurant && restaurantResults.length > 0 && (
                                <View style={styles.resultsCard}>
                                    {restaurantResults.map((r) => (
                                        <TouchableOpacity key={r._id} style={styles.resultRow} onPress={() => setSelectedRestaurant(r)}>
                                            <Ionicons name="location-outline" size={16} color="#999" />
                                            <Text style={styles.resultText}>
                                                {r.profile_name} • {r.handle}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            )}
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#0a0a0a",
    },
    keyboardView: {
        flex: 1,
    },
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: "#2a2a2a",
    },
    headerTitle: {
        color: "#fff",
        fontSize: 18,
        fontWeight: "600",
    },
    postButton: {
        color: "#FF6B6B",
        fontSize: 16,
        fontWeight: "600",
    },
    postButtonDisabled: {
        color: "#666",
    },
    content: {
        padding: 16,
    },
    imagePicker: {
        aspectRatio: 1,
        backgroundColor: "#1a1a1a",
        borderRadius: 12,
        justifyContent: "center",
        alignItems: "center",
        borderWidth: 2,
        borderColor: "#2a2a2a",
        borderStyle: "dashed",
    },
    imagePickerText: {
        color: "#666",
        fontSize: 16,
        marginTop: 16,
        marginBottom: 24,
    },
    imageButtons: {
        flexDirection: "row",
        gap: 16,
    },
    imageButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        backgroundColor: "#FF6B6B",
        paddingHorizontal: 24,
        paddingVertical: 12,
        borderRadius: 8,
    },
    imageButtonText: {
        color: "#fff",
        fontSize: 14,
        fontWeight: "600",
    },
    imageContainer: {
        position: "relative",
        aspectRatio: 1,
        borderRadius: 12,
        overflow: "hidden",
    },
    selectedImage: {
        width: "100%",
        height: "100%",
    },
    removeImage: {
        position: "absolute",
        top: 12,
        right: 12,
    },
    form: {
        marginTop: 24,
        gap: 24,
    },
    captionInput: {
        backgroundColor: "#1a1a1a",
        borderRadius: 12,
        padding: 16,
        color: "#fff",
        fontSize: 16,
        minHeight: 100,
        textAlignVertical: "top",
    },
    ratingContainer: {
        gap: 12,
    },
    label: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "600",
    },
    stars: {
        flexDirection: "row",
        gap: 8,
    },
    promoToggle: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    promoToggleText: {
        color: "#fff",
        fontSize: 16,
    },
    promoSection: {
        backgroundColor: "#1a1a1a",
        borderRadius: 12,
        padding: 16,
        gap: 12,
    },
    promoHint: {
        color: "#999",
        fontSize: 14,
    },
    promoInput: {
        backgroundColor: "#2a2a2a",
        borderRadius: 8,
        padding: 12,
        color: "#fff",
        fontSize: 14,
        minHeight: 60,
        textAlignVertical: "top",
    },
    promoNote: {
        color: "#666",
        fontSize: 12,
        fontStyle: "italic",
    },
    tagSection: { gap: 8 },
    searchRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        backgroundColor: "#1a1a1a",
        borderRadius: 12,
        paddingHorizontal: 12,
        height: 48,
        borderWidth: 1,
        borderColor: "#2a2a2a",
    },
    searchInput: { flex: 1, color: "#fff", fontSize: 14 },
    resultsCard: {
        marginTop: 6,
        backgroundColor: "#1a1a1a",
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "#2a2a2a",
        overflow: "hidden",
    },
    resultRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: "#2a2a2a",
    },
    resultText: { color: "#fff", fontSize: 14 },
    selectedPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        alignSelf: "flex-start",
        backgroundColor: "#2a2a2a",
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "#FF6B6B",
    },
    selectedText: { color: "#fff", fontSize: 12 },
})
