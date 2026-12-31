// Generated: runs every test method (a static method whose name starts with "test") of the test classes.
package __PKG__.tests;

import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.Arrays;
import java.util.Comparator;

public final class AllTests {
    private AllTests() {}

    private static final Class<?>[] CLASSES = new Class<?>[] {
__CLASSES__
    };

    public static void main(String[] args) {
        int passed = 0;
        int failed = 0;
        for (Class<?> c : CLASSES) {
            Method[] methods = c.getDeclaredMethods();
            Arrays.sort(methods, Comparator.comparing(Method::getName));
            for (Method m : methods) {
                if (!m.getName().startsWith("test") || !Modifier.isStatic(m.getModifiers()) || m.getParameterCount() != 0) continue;
                String name = c.getSimpleName() + "." + m.getName();
                try {
                    m.setAccessible(true);
                    m.invoke(null);
                    passed++;
                    System.out.println("ok   " + name);
                } catch (InvocationTargetException e) {
                    failed++;
                    Throwable cause = e.getCause() == null ? e : e.getCause();
                    System.out.println("FAIL " + name + ": " + cause);
                } catch (ReflectiveOperationException | RuntimeException e) {
                    failed++;
                    System.out.println("FAIL " + name + ": " + e);
                }
            }
        }
        System.out.println(passed + " passed, " + failed + " failed");
        System.exit(failed == 0 && passed > 0 ? 0 : 1);
    }
}
