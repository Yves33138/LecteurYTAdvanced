await store.setJSON(KEY, sequences);

      return Response.json({
        success: true,
        count: sequences.length
      });
    }

    return new Response("Méthode non autorisée", {
      status: 405
    });

  } catch (error) {
    console.error(error);

    return Response.json(
      { error: "Erreur serveur" },
      { status: 500 }
    );
  }
}