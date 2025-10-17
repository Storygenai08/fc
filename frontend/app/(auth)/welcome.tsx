import React from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Dimensions,
    ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withTiming,
    withRepeat,
    withSequence,
    interpolate,
    useAnimatedScrollHandler,
} from 'react-native-reanimated';

const { width, height } = Dimensions.get('window');

// --- Reusable Component for Scroll-Reveal Animations ---
// This component makes its children fade and slide in when scrolled into view.
const ScrollReveal = ({ children, scrollY, revealPoint }) => {
    const animatedStyle = useAnimatedStyle(() => {
        // Interpolate opacity and position based on scroll position
        const opacity = interpolate(
            scrollY.value,
            [revealPoint - 300, revealPoint],
            [0, 1],
            'clamp'
        );
        const translateY = interpolate(
            scrollY.value,
            [revealPoint - 300, revealPoint],
            [50, 0],
            'clamp'
        );

        return {
            opacity,
            transform: [{ translateY }],
        };
    });

    return <Animated.View style={animatedStyle}>{children}</Animated.View>;
};

// --- Aesthetic Background Graphic Component ---
// Creates a slow, mesmerizing "nebula" or "aurora" effect.
const AestheticBackground = () => {
    const anim1 = useSharedValue(0);
    const anim2 = useSharedValue(0);

    React.useEffect(() => {
        anim1.value = withRepeat(
            withTiming(1, { duration: 15000 }),
            -1,
            true
        );
        anim2.value = withRepeat(
            withTiming(1, { duration: 20000 }),
            -1,
            true
        );
    }, []);

    const circle1Style = useAnimatedStyle(() => {
        const translateX = interpolate(anim1.value, [0, 1], [-width * 0.2, width * 0.2]);
        const translateY = interpolate(anim2.value, [0, 1], [-height * 0.1, height * 0.1]);
        const scale = interpolate(anim1.value, [0, 1], [1, 1.3]);
        return {
            transform: [{ translateX }, { translateY }, { scale }],
        };
    });

    const circle2Style = useAnimatedStyle(() => {
        const translateX = interpolate(anim2.value, [0, 1], [width * 0.3, -width * 0.3]);
        const translateY = interpolate(anim1.value, [0, 1], [height * 0.2, -height * 0.2]);
        const scale = interpolate(anim2.value, [0, 1], [1.4, 1]);
        return {
            transform: [{ translateX }, { translateY }, { scale }],
        };
    });

    return (
        <View style={styles.backgroundContainer}>
            <Animated.View style={[styles.backgroundCircle, styles.circle1, circle1Style]} />
            <Animated.View style={[styles.backgroundCircle, styles.circle2, circle2Style]} />
        </View>
    );
};


export default function WelcomeScreen() {
    const router = useRouter();
    const scrollY = useSharedValue(0);

    // Animate elements on load
    const heroOpacity = useSharedValue(0);
    const heroTranslateY = useSharedValue(20);

    React.useEffect(() => {
        heroOpacity.value = withTiming(1, { duration: 1000 });
        heroTranslateY.value = withTiming(0, { duration: 1000 });
    }, []);

    const heroStyle = useAnimatedStyle(() => ({
        opacity: heroOpacity.value,
        transform: [{ translateY: heroTranslateY.value }],
    }));

    // Track scroll position
    const scrollHandler = useAnimatedScrollHandler((event) => {
        scrollY.value = event.contentOffset.y;
    });

    const features = [
        {
            icon: 'camera-outline',
            title: 'Capture the Moment',
            description: 'Upload high-quality photos of your meals. Our interface makes it simple to add details, tag restaurants, and share your culinary journey instantly.',
        },
        {
            icon: 'star-outline',
            title: 'Honest Reviews, Real Foodies',
            description: 'Rate dishes, not just restaurants. Provide detailed feedback that helps the community discover hidden gems and order the best a place has to offer.',
        },
        {
            icon: 'gift-outline',
            title: 'Exclusive Promoter Rewards',
            description: 'Become a promoter for your favorite spots. Share unique codes and earn loyalty points when others use them, unlocking special deals and discounts.',
        },
    ];

    return (
        <View style={styles.container}>
            <StatusBar style="light" />
            <AestheticBackground />

            {/* --- Top Header for Login/Join --- */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.push('/(auth)/login')}>
                    <Text style={styles.headerLink}>Log In</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={styles.headerButton}
                    onPress={() => router.push('/(auth)/register')}
                >
                    <Text style={styles.headerButtonText}>Join</Text>
                </TouchableOpacity>
            </View>

            <Animated.ScrollView
                onScroll={scrollHandler}
                scrollEventThrottle={16} // Important for smooth animation
                showsVerticalScrollIndicator={false}
            >
                {/* --- Hero Section (First Screen) --- */}
                <Animated.View style={[styles.heroContainer, heroStyle]}>
                    <View style={styles.iconContainer}>
                        <Ionicons name="restaurant" size={60} color="#FF4141" />
                    </View>
                    <Text style={styles.title}>Foodie's Circle</Text>
                    <Text style={styles.subtitle}>
                        Your community for authentic food discovery and reviews.
                    </Text>
                    <View style={styles.scrollIndicator}>
                        <Ionicons name="chevron-down" size={32} color="#555" />
                    </View>
                </Animated.View>

                {/* --- Features Section with Scroll Reveal --- */}
                <View style={styles.featuresContainer}>
                    <Text style={styles.sectionTitle}>What's Inside?</Text>
                    {features.map((feature, index) => (
                        <ScrollReveal key={index} scrollY={scrollY} revealPoint={index * 200}>
                            <View style={styles.featureCard}>
                                <Ionicons name={feature.icon} size={36} color="#FF4141" />
                                <Text style={styles.featureTitle}>{feature.title}</Text>
                                <Text style={styles.featureDescription}>{feature.description}</Text>
                            </View>
                        </ScrollReveal>
                    ))}
                </View>

                {/* --- Final Call to Action --- */}
                <View style={styles.ctaContainer}>
                    <ScrollReveal scrollY={scrollY} revealPoint={height * 0.8}>
                        <Text style={styles.ctaTitle}>Ready to Join the Circle?</Text>
                        <Text style={styles.ctaSubtitle}>
                            Sign up today and start sharing your passion for food.
                        </Text>
                        <TouchableOpacity
                            style={styles.primaryButton}
                            onPress={() => router.push('/(auth)/register')}
                        >
                            <Text style={styles.primaryButtonText}>Create Your Account</Text>
                        </TouchableOpacity>
                    </ScrollReveal>
                </View>
            </Animated.ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0D0D0D', // A slightly softer black
    },
    // --- Aesthetic Background Styles ---
    backgroundContainer: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
    },
    backgroundCircle: {
        position: 'absolute',
        width: width * 1.5,
        height: width * 1.5,
        borderRadius: width * 0.75,
    },
    circle1: {
        backgroundColor: 'rgba(255, 65, 65, 0.15)', // Faint red glow
        top: '-30%',
        left: '-30%',
    },
    circle2: {
        backgroundColor: 'rgba(255, 65, 65, 0.1)', // Even fainter red glow
        bottom: '-40%',
        right: '-40%',
    },
    // --- Header Styles ---
    header: {
        position: 'absolute',
        top: 50,
        left: 0,
        right: 0,
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        paddingHorizontal: 24,
        zIndex: 10,
    },
    headerLink: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '500',
        marginRight: 20,
    },
    headerButton: {
        backgroundColor: '#FF4141',
        paddingVertical: 8,
        paddingHorizontal: 16,
        borderRadius: 20,
    },
    headerButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    // --- Hero Section Styles ---
    heroContainer: {
        height: height,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 24,
    },
    iconContainer: {
        marginBottom: 20,
        shadowColor: '#FF4141',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.7,
        shadowRadius: 20,
    },
    title: {
        fontSize: 48,
        fontWeight: '800',
        color: '#FFFFFF',
        textAlign: 'center',
        marginBottom: 12,
    },
    subtitle: {
        fontSize: 18,
        color: '#A0A0A0',
        textAlign: 'center',
        fontWeight: '300',
        maxWidth: '80%',
    },
    scrollIndicator: {
        position: 'absolute',
        bottom: 40,
    },
    // --- Features Section Styles ---
    featuresContainer: {
        paddingVertical: 60,
        paddingHorizontal: 24,
        backgroundColor: 'rgba(18, 18, 18, 0.8)', // Semi-transparent overlay
    },
    sectionTitle: {
        fontSize: 32,
        fontWeight: '700',
        color: '#fff',
        textAlign: 'center',
        marginBottom: 40,
    },
    featureCard: {
        backgroundColor: '#1C1C1C',
        borderRadius: 16,
        padding: 24,
        marginBottom: 24,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.05)',
    },
    featureTitle: {
        fontSize: 22,
        fontWeight: '600',
        color: '#fff',
        marginTop: 16,
        marginBottom: 8,
    },
    featureDescription: {
        fontSize: 15,
        color: '#A0A0A0',
        textAlign: 'center',
        lineHeight: 22,
    },
    // --- Final CTA Styles ---
    ctaContainer: {
        paddingVertical: 80,
        paddingHorizontal: 24,
        alignItems: 'center',
    },
    ctaTitle: {
        fontSize: 28,
        fontWeight: '700',
        color: '#fff',
        textAlign: 'center',
        marginBottom: 12,
    },
    ctaSubtitle: {
        fontSize: 16,
        color: '#A0A0A0',
        textAlign: 'center',
        marginBottom: 32,
        maxWidth: '90%',
    },
    primaryButton: {
        backgroundColor: '#FF4141',
        paddingVertical: 16,
        paddingHorizontal: 40,
        borderRadius: 30,
        alignItems: 'center',
    },
    primaryButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '600',
    },
});