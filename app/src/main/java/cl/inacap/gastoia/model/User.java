package cl.inacap.gastoia.model;

public class User {
    /** Identificador del usuario: uuid de Supabase Auth, o el id local convertido a texto. */
    public String id;
    public String email;
    public boolean consent;

    public User(String id, String email, boolean consent) {
        this.id = id;
        this.email = email;
        this.consent = consent;
    }
}
